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
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map(({ tablename }) => `"${tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}

let counter = 0;
export async function createUser(role, data = {}) {
  counter += 1;
  return prisma.user.create({
    data: {
      name: `Pengguna ${role} ${counter}`,
      email: `${role}${counter}@uji.test`,
      role,
      passwordHash: await passwordHash,
      emailVerifiedAt: new Date(),
      ...data,
    },
  });
}

export async function loginAs(role, data) {
  const user = await createUser(role, data);
  const res = await api().post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { user, token: res.body.data.accessToken, cookie: res.headers['set-cookie'] };
}
