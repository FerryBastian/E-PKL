import { execFileSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

// Membuat database test bila belum ada, lalu menerapkan migration. Tidak ada reset; data dibersihkan per test (helpers.resetDb).
export default async function setup({ config }) {
  const testUrl = new URL(config.env.DATABASE_URL);
  const dbName = testUrl.pathname.slice(1);
  if (!dbName.endsWith('_test')) throw new Error(`Refusing to run tests against non-test database: ${dbName}`);

  const adminUrl = new URL(testUrl);
  adminUrl.pathname = '/postgres';
  const admin = new PrismaClient({ datasourceUrl: adminUrl.toString() });
  try {
    const [{ exists }] = await admin.$queryRaw`SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = ${dbName}) AS exists`;
    if (!exists) await admin.$executeRawUnsafe(`CREATE DATABASE "${dbName.replaceAll('"', '')}"`);
  } finally {
    await admin.$disconnect();
  }

  // Migration yang menambah batas data (mis. indeks unik) gagal bila sisa data test sebelumnya melanggarnya, dan sisa itu selalu
  // ada karena data hanya dibuang di awal tiap test. Database test sekali pakai, jadi dimulai bersih seperti helpers.resetDb
  // (tabel companies tidak dikosongkan: isinya berasal dari migration).
  const cleaner = new PrismaClient({ datasourceUrl: testUrl.toString() });
  try {
    const tables = await cleaner.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'companies')`;
    if (tables.length) await cleaner.$executeRawUnsafe(`TRUNCATE ${tables.map(({ tablename }) => `"${tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
  } finally {
    await cleaner.$disconnect();
  }

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    stdio: 'pipe',
  });
}
