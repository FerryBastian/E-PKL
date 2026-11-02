import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import { defaultLetterTemplates } from '../src/config/letter-templates.js';
import { settingDefinitions } from '../src/config/settings-definitions.js';

const prisma = new PrismaClient();
const isProduction = process.env.NODE_ENV === 'production';

// Data contoh untuk pengembangan. Nama divisi, workshop, dan sekolah di bawah bukan data perusahaan;
// di produksi data referensi diisi HRD/admin lewat aplikasi.
// Deskripsi dan kegiatan tampil di beranda publik; hanya diisi bila kolomnya masih kosong.
const sampleDivisions = [
  {
    name: 'Produksi',
    deskripsi: 'Merakit dan menyelesaikan produk di lini produksi.',
    workshops: {
      'WS Perakitan': 'Membantu operator merakit rangka\nMemeriksa kelengkapan komponen sebelum perakitan\nMencatat hasil produksi per shift',
      'WS Pengecatan': 'Menyiapkan permukaan sebelum dicat\nMembantu proses pengecatan dan pengeringan\nMenjaga kebersihan area cat',
    },
  },
  {
    name: 'Maintenance',
    deskripsi: 'Merawat mesin dan instalasi listrik supaya lini produksi tidak berhenti.',
    workshops: {
      'WS Mekanik': 'Pemeliharaan preventif mesin press\nMembantu penggantian komponen aus\nMengisi lembar perawatan mesin',
      'WS Elektrik': 'Membantu perawatan panel listrik lini produksi\nPengecekan kabel dan sensor\nMendokumentasikan pekerjaan perbaikan',
    },
  },
  {
    name: 'Quality Control',
    deskripsi: 'Memastikan produk sesuai standar sebelum dikirim.',
    workshops: { 'WS Inspeksi': 'Pengecekan dimensi dengan alat ukur\nMencatat hasil inspeksi\nMemisahkan produk yang tidak sesuai' },
  },
];
const sampleMajors = ['Teknik Mesin', 'Teknik Elektro', 'Teknik Kendaraan Ringan', 'Teknik Komputer dan Jaringan', 'Akuntansi'];

async function seedSettings() {
  for (const [key, { value, description }] of Object.entries(settingDefinitions)) {
    // Nilai yang sudah diubah admin tidak ditimpa saat seed dijalankan ulang.
    await prisma.setting.upsert({ where: { key }, update: { description }, create: { key, value, description } });
  }
}

async function seedLetterTemplates() {
  for (const [type, template] of Object.entries(defaultLetterTemplates)) {
    // Template yang sudah ada (mungkin sudah diubah admin) tidak ditimpa.
    if (await prisma.letterTemplate.findFirst({ where: { type } })) continue;
    await prisma.letterTemplate.create({ data: { type, ...template } });
  }
}

async function seedUser({ email, name, role, password, divisionId = null, schoolId = null, canSwitchRole = false }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing;
  return prisma.user.create({
    data: { email, name, role, divisionId, schoolId, canSwitchRole, passwordHash: await argon2.hash(password), emailVerifiedAt: new Date(), approvedAt: new Date() },
  });
}

// Workshop PIC contoh (kelak dari data karyawan DBIS). Hanya mengisi akun yang belum punya workshop.
async function seedWorkshop(email, divisionId, name) {
  const workshop = await prisma.workshop.findUnique({ where: { divisionId_name: { divisionId, name } } });
  if (workshop) await prisma.user.updateMany({ where: { email, workshopId: null }, data: { workshopId: workshop.id } });
}

async function seedSampleReferences() {
  const divisions = [];
  for (const { name, deskripsi, workshops } of sampleDivisions) {
    const division = await prisma.division.upsert({ where: { name }, update: {}, create: { name, deskripsi } });
    await prisma.division.updateMany({ where: { id: division.id, deskripsi: null }, data: { deskripsi } });
    for (const [workshop, kegiatan] of Object.entries(workshops)) {
      const row = await prisma.workshop.upsert({
        where: { divisionId_name: { divisionId: division.id, name: workshop } },
        update: {},
        create: { divisionId: division.id, name: workshop, kegiatan },
      });
      await prisma.workshop.updateMany({ where: { id: row.id, kegiatan: null }, data: { kegiatan } });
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
  await seedLetterTemplates();

  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPassword || adminPassword.length < 12) throw new Error('SEED_ADMIN_PASSWORD must be set (at least 12 characters)');
  await seedUser({ email: (process.env.SEED_ADMIN_EMAIL || 'admin@epkl.test').toLowerCase(), name: 'Administrator', role: 'admin', password: adminPassword });

  if (isProduction) return;
  const { divisions, school } = await seedSampleReferences();
  const devPassword = process.env.SEED_DEV_PASSWORD;
  if (!devPassword) {
    console.log('SEED_DEV_PASSWORD is empty, skipping sample hrd/divisi/pemohon accounts.');
    return;
  }
  await seedUser({ email: 'hrd@epkl.test', name: 'Akun HRD Contoh', role: 'hrd', password: devPassword });
  await seedUser({ email: 'divisi@epkl.test', name: 'Akun Divisi Contoh', role: 'divisi', password: devPassword, divisionId: divisions[0].id });
  await seedWorkshop('divisi@epkl.test', divisions[0].id, 'WS Perakitan');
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
