import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import { settingDefinitions } from '../src/config/settings-definitions.js';

const prisma = new PrismaClient();

// Data awal saja (2026-11-12): pengaturan dan akun admin. Akun, divisi, jurusan, sekolah, dan data demo contoh dihapus
// dari seeder karena sistem mulai memakai data asli; divisi, sekolah, dan peserta diisi HRD/admin lewat aplikasi atau
// impor sheet (scripts/impor-sheet-pkl.js). Perusahaan dibuat oleh migration multi perusahaan.

async function seedSettings() {
  for (const [key, { value, description }] of Object.entries(settingDefinitions)) {
    // Nilai yang sudah diubah admin tidak ditimpa saat seed dijalankan ulang.
    await prisma.setting.upsert({ where: { key }, update: { description }, create: { key, value, description } });
  }
}

async function seedAdmin() {
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 12) throw new Error('SEED_ADMIN_PASSWORD must be set (at least 12 characters)');
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@epkl.test').toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) return;
  await prisma.user.create({
    data: { email, name: 'Administrator', role: 'admin', passwordHash: await argon2.hash(password), emailVerifiedAt: new Date(), approvedAt: new Date() },
  });
}

async function main() {
  await seedSettings();
  await seedAdmin();
}

main()
  .then(() => console.log('Seed selesai.'))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
