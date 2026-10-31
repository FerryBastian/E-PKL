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

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    stdio: 'pipe',
  });
}
