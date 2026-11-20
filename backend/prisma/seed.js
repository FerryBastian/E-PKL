import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import { isPerCompany, settingDefinitions } from '../src/config/settings-definitions.js';

const prisma = new PrismaClient();
const isProduction = process.env.NODE_ENV === 'production';

// Data contoh untuk pengembangan. Divisi dan workshop memakai nama asli dari sheet PKL Berjalan DTECH (koreksi klien
// 2026-11-11, menggantikan divisi rekaan); sekolah tetap contoh. Deskripsi dan kegiatan (tampil di beranda publik) belum
// dari klien, jadi dikosongkan dan diisi HRD lewat aplikasi. Data produksi diisi HRD/admin atau impor sheet.
const sampleDivisions = [
  { name: 'Assembly', workshops: ['Workshop Bener', 'Workshop Noborejo'] },
  { name: 'Integrator Electrical', workshops: ['Workshop Noborejo'] },
  { name: 'Operator CNC', workshops: ['Workshop Noborejo'] },
];
const sampleMajors = ['Teknik Mesin', 'Teknik Elektro', 'Teknik Kendaraan Ringan', 'Teknik Komputer dan Jaringan', 'Akuntansi'];

// Pengaturan per perusahaan mendapat satu baris per perusahaan, yang global satu baris tanpa perusahaan. Nilai yang sudah
// diubah admin tidak ditimpa saat seed dijalankan ulang; kontak HRD tetap bawaan (kosong) sampai diisi per perusahaan.
async function seedSettings() {
  const companies = await prisma.company.findMany({ select: { id: true } });
  for (const [key, { value, description }] of Object.entries(settingDefinitions)) {
    for (const companyId of isPerCompany(key) ? companies.map((c) => c.id) : [null]) {
      const existing = await prisma.setting.findFirst({ where: { key, companyId } });
      if (existing) await prisma.setting.update({ where: { id: existing.id }, data: { description } });
      else await prisma.setting.create({ data: { key, companyId, value, description } });
    }
  }
}

// Perusahaan dibuat oleh migration multi perusahaan (docs/multi-perusahaan.md); seed hanya mencari id-nya.
async function companyIdOf(kode) {
  const company = await prisma.company.findUnique({ where: { kode }, select: { id: true } });
  if (!company) throw new Error(`Perusahaan ${kode} belum ada. Jalankan prisma migrate deploy lebih dulu.`);
  return company.id;
}

// HRD dan Divisi wajib punya perusahaan; akun lama yang belum punya diisi tanpa mengubah isian lain.
async function seedUser({ email, name, role, password, divisionId = null, workshopId = null, schoolId = null, companyId = null, canSwitchRole = false }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (companyId && !existing.companyId) return prisma.user.update({ where: { id: existing.id }, data: { companyId } });
    return existing;
  }
  return prisma.user.create({
    // Akun instansi contoh sudah disetujui bergabung ke instansinya; tanpa ini menu instansi tertutup (audit 2026-11-19).
    data: {
      email, name, role, divisionId, workshopId, schoolId, companyId, canSwitchRole, passwordHash: await argon2.hash(password), emailVerifiedAt: new Date(), approvedAt: new Date(),
      ...(role === 'pemohon' && schoolId ? { schoolVerifiedAt: new Date() } : {}),
    },
  });
}

// Workshop PIC contoh (kelak dari data karyawan DBIS). Hanya mengisi akun yang belum punya workshop.
async function seedWorkshop(email, divisionId, name) {
  const workshop = await prisma.workshop.findUnique({ where: { divisionId_name: { divisionId, name } } });
  if (workshop) await prisma.user.updateMany({ where: { email, workshopId: null }, data: { workshopId: workshop.id } });
}

async function seedSampleReferences(companyId) {
  const divisions = [];
  for (const { name, workshops } of sampleDivisions) {
    const division = await prisma.division.upsert({ where: { companyId_name: { companyId, name } }, update: {}, create: { companyId, name } });
    for (const workshop of workshops) {
      await prisma.workshop.upsert({ where: { divisionId_name: { divisionId: division.id, name: workshop } }, update: {}, create: { divisionId: division.id, name: workshop } });
    }
    divisions.push(division);
  }
  for (const name of sampleMajors) await prisma.major.upsert({ where: { name }, update: {}, create: { name } });
  const school = await prisma.school.findFirst({ where: { name: 'SMK Contoh' } })
    ?? await prisma.school.create({ data: { name: 'SMK Contoh', type: 'smk', contactEmail: 'sekolah@epkl.test' } });
  return { divisions, school };
}

async function main() {
  await seedSettings();

  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPassword || adminPassword.length < 12) throw new Error('SEED_ADMIN_PASSWORD must be set (at least 12 characters)');
  await seedUser({ email: (process.env.SEED_ADMIN_EMAIL || 'admin@epkl.test').toLowerCase(), name: 'Administrator', role: 'admin', password: adminPassword });

  if (isProduction) return;
  const dtech = await companyIdOf('dtech');
  const bmi = await companyIdOf('bmi');
  const { divisions, school } = await seedSampleReferences(dtech);
  const devPassword = process.env.SEED_DEV_PASSWORD;
  if (!devPassword) {
    console.log('SEED_DEV_PASSWORD is empty, skipping sample hrd/divisi/pemohon accounts.');
    return;
  }
  await seedUser({ email: 'hrd@epkl.test', name: 'Akun HRD Contoh', role: 'hrd', password: devPassword, companyId: dtech });
  await seedUser({ email: 'divisi@epkl.test', name: 'Akun Divisi Contoh', role: 'divisi', password: devPassword, divisionId: divisions[0].id, companyId: dtech });
  await seedWorkshop('divisi@epkl.test', divisions[0].id, 'Workshop Bener');
  // Akun contoh BMI. Divisinya Operator CNC Muhasa, nama di daftar divisi klien (dipakai juga oleh data demo BMI); bila belum
  // diimpor, dibuat tanpa deskripsi supaya beranda publik tidak memuat kegiatan karangan.
  const bmiDivision = await prisma.division.upsert({ where: { companyId_name: { companyId: bmi, name: 'Operator CNC Muhasa' } }, update: {}, create: { companyId: bmi, name: 'Operator CNC Muhasa' } });
  await seedUser({ email: 'hrd-bmi@epkl.test', name: 'Akun HRD BMI Contoh', role: 'hrd', password: devPassword, companyId: bmi });
  // Satu penempatan hanya punya satu PIC (2026-11-14): Operator CNC Muhasa punya beberapa workshop, dan akun ini memegang WORKSHOP
  // MUHASA. Workshop Operator CNC Muhasa lain mendapat akun PIC sendiri dari data demo BMI (seed-demo.js).
  const muhasa = await prisma.workshop.upsert({
    where: { divisionId_name: { divisionId: bmiDivision.id, name: 'Workshop Muhasa' } }, update: {}, create: { divisionId: bmiDivision.id, name: 'Workshop Muhasa' },
  });
  await seedUser({ email: 'divisi-bmi@epkl.test', name: 'Akun Divisi BMI Contoh', role: 'divisi', password: devPassword, divisionId: bmiDivision.id, workshopId: muhasa.id, companyId: bmi });
  // Pemohon contoh: perwakilan instansi SMK Contoh (hanya instansi yang mendaftarkan PKL).
  await seedUser({ email: 'sekolah@epkl.test', name: 'Akun Sekolah Contoh', role: 'pemohon', password: devPassword, schoolId: school.id });
  // Superadmin demo: berperan admin dan bisa beralih ke akun lain lewat strip Mode demo (perlu ROLE_SWITCH_ENABLED=true).
  await seedUser({ email: 'superadmin@epkl.test', name: 'Superadmin Demo', role: 'admin', password: devPassword, canSwitchRole: true });

  // Diimpor hanya bila diminta: modulnya memuat service aplikasi beserta validasi env-nya.
  if (process.env.SEED_DEMO_DATA === 'true') {
    const { seedDemoData } = await import('./seed-demo.js');
    await seedDemoData(devPassword);
  }
}

main()
  .then(() => console.log('Seed selesai.'))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
