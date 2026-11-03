import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { PASSWORD, api, createUser, resetDb } from './helpers.js';

// Limiter dilewati di lingkungan test (middleware/rate-limit.js); di sini dinyalakan sementara. Penghitungnya disimpan di
// memori per IP dan per limiter, jadi kedua kasus tidak saling memengaruhi.
const originalEnv = env.nodeEnv;
beforeEach(async () => {
  await resetDb();
  env.nodeEnv = 'development';
});
afterEach(() => { env.nodeEnv = originalEnv; });

describe('batas percobaan masuk', () => {
  it('masuk yang berhasil tidak dihitung; percobaan gagal ke-11 ditolak', async () => {
    const user = await createUser('hrd');
    for (let i = 0; i < 12; i += 1) {
      expect((await api().post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD })).status).toBe(200);
    }
    const statuses = [];
    for (let i = 0; i < 11; i += 1) statuses.push((await api().post('/api/v1/auth/login').send({ email: user.email, password: 'salah-sekali-123' })).status);
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('masuk dengan Google punya jatah sendiri dan dikembalikan ke halaman Masuk saat habis', async () => {
    let last;
    for (let i = 0; i < 31; i += 1) last = await api().get('/api/v1/auth/google/callback');
    expect(last.status).toBe(302);
    expect(last.headers.location).toBe(`${env.appBaseUrl}/masuk?alasan=google-terlalu-sering`);
  });
});
