import argon2 from 'argon2';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

export const api = () => request(app);
export const PASSWORD = 'kata-sandi-uji-123';
const passwordHash = argon2.hash(PASSWORD);

export async function resetDb() {
  const [{ db }] = await prisma.$queryRaw`SELECT current_database() AS db`;
  if (!db.endsWith('_test')) throw new Error(`Refusing to truncate non-test database: ${db}`);
  // Tabel companies berisi DTECH dan BMI dari migration dan tidak dikosongkan.
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'companies')`;
  const list = tables.map(({ tablename }) => `"${tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
  // Isian sertifikat dan gambar yang diubah test dikembalikan; id gambar menunjuk ke tabel files yang baru dikosongkan.
  await prisma.$executeRawUnsafe(`UPDATE "companies" SET "logo_file_id" = NULL, "cap_file_id" = NULL, "tanda_tangan_file_id" = NULL, "kop_file_id" = NULL, "tanda_tangan_surat_file_id" = NULL, "cap_surat_file_id" = NULL,
    "penanda_tangan_sertifikat" = NULL, "jabatan_penanda_tangan_sertifikat" = NULL, "kode_formulir_sertifikat" = NULL`);
}

let counter = 0;
export const companyId = async (kode = 'dtech') => (await prisma.company.findUnique({ where: { kode }, select: { id: true } })).id;

// HRD dan Divisi selalu milik satu perusahaan; bawaannya DTECH.
export async function createUser(role, data = {}) {
  counter += 1;
  const company = ['hrd', 'divisi'].includes(role) && !('companyId' in data) ? { companyId: await companyId() } : {};
  // Akun instansi uji yang langsung diberi instansi dianggap sudah disetujui bergabung, kecuali dinyatakan lain.
  const verified = role === 'pemohon' && data.schoolId && !('schoolVerifiedAt' in data) ? { schoolVerifiedAt: new Date() } : {};
  return prisma.user.create({
    data: {
      name: `Pengguna ${role} ${counter}`,
      email: `${role}${counter}@uji.test`,
      role,
      passwordHash: await passwordHash,
      emailVerifiedAt: new Date(),
      approvedAt: new Date(),
      ...company,
      ...verified,
      ...data,
    },
  });
}

export async function loginAs(role, data) {
  // Satu penempatan (divisi dan workshop) hanya punya satu PIC Divisi aktif (2026-11-14): bila akunnya sudah ada, misalnya
  // PIC kuota di fixture test, test memakai akun itu, bukan membuat PIC kedua yang ditolak indeks unik.
  const existing = role === 'divisi' && data?.divisionId
    ? await prisma.user.findFirst({ where: { role: 'divisi', isActive: true, divisionId: data.divisionId, workshopId: data.workshopId ?? null } })
    : null;
  const user = existing ?? await createUser(role, data);
  const res = await api().post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { user, token: res.body.data.accessToken, cookie: res.headers['set-cookie'] };
}

export const auth = (token) => ({ Authorization: `Bearer ${token}` });

// Notifikasi aplikasi (lonceng) milik satu akun, terbaru di atas.
export const inboxOf = (userId, jenis) => prisma.inboxNotification.findMany({ where: { userId, ...(jenis ? { jenis } : {}) }, orderBy: { id: 'desc' } });

// `uploadedBy`: akun pengunggah. Berkas MOU dan proposal hanya bisa ditautkan oleh pengunggahnya sendiri.
export const createFile = (category = 'mou', uploadedBy = null) => prisma.file.create({
  data: { originalName: 'mou.pdf', storedPath: '2026/01/uji.pdf', mime: 'application/pdf', size: 10, sha256: 'x'.repeat(64), category, uploadedBy },
});

export const createSchool = (data = {}) => prisma.school.create({ data: { name: `SMK Uji ${++counter}`, type: 'smk', ...data } });

// MOU langsung di database; tanggal dalam string "YYYY-MM-DD".
export async function createMou(schoolId, { status = 'aktif', tanggalMulai, tanggalBerakhir, nomor = 'MOU/UJI/1' } = {}) {
  const file = await createFile();
  return prisma.mou.create({
    data: {
      schoolId, status, nomor, fileId: file.id,
      tanggalMulai: tanggalMulai ? new Date(`${tanggalMulai}T00:00:00Z`) : null,
      tanggalBerakhir: tanggalBerakhir ? new Date(`${tanggalBerakhir}T00:00:00Z`) : null,
    },
  });
}

// Tanda tangan contoh untuk mengirim nilai akhir (wajib sejak 2026-11-20): PNG 1x1 sebagai data URL.
export const TTD = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
// PNG RGBA 10x10 dengan kepala yang sah tetapi isi yang bukan data zlib.
export const BROKEN_TTD = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAD0lEQVRidWthbiBkYXRhIHpsaWL45DLuAAAAAElFTkSuQmCC';
