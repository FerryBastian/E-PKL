import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { hashToken } from '../src/utils/tokens.js';
import { PASSWORD, api, auth as authHeader, createUser, loginAs, resetDb } from './helpers.js';

const refreshCookieValue = (cookies) => cookies.find((c) => c.startsWith('epkl_refresh=')).split(';')[0].split('=')[1];

beforeEach(resetDb);

describe('POST /auth/login', () => {
  it('mengembalikan access token, profil, dan cookie refresh httpOnly', async () => {
    const user = await createUser('hrd');
    const res = await api().post('/api/v1/auth/login').send({ email: user.email.toUpperCase(), password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: user.id, role: 'hrd' });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('epkl_refresh='));
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
  });

  it('menolak kata sandi salah, email tidak terdaftar, dan akun nonaktif dengan pesan yang sama', async () => {
    const user = await createUser('hrd');
    const inactive = await createUser('hrd', { isActive: false });
    const wrong = await api().post('/api/v1/auth/login').send({ email: user.email, password: 'salah-sekali' });
    const unknown = await api().post('/api/v1/auth/login').send({ email: 'tidak.ada@uji.test', password: PASSWORD });
    const off = await api().post('/api/v1/auth/login').send({ email: inactive.email, password: PASSWORD });
    for (const res of [wrong, unknown, off]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    }
  });

  it('menolak akun sekolah yang emailnya belum diverifikasi', async () => {
    const user = await createUser('sekolah', { emailVerifiedAt: null });
    const res = await api().post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('mengembalikan error per field untuk isian tidak valid', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: 'bukan-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(expect.arrayContaining([
      { field: 'email', message: 'Alamat email tidak valid.' },
      { field: 'password', message: 'Wajib diisi.' },
    ]));
  });
});

describe('authenticate dan authorize', () => {
  it('menolak request tanpa token atau dengan token rusak', async () => {
    expect((await api().get('/api/v1/auth/me')).status).toBe(401);
    expect((await api().get('/api/v1/auth/me').set('Authorization', 'Bearer rusak')).status).toBe(401);
  });

  it('mengembalikan profil pengguna yang masuk', async () => {
    const { user, token } = await loginAs('divisi');
    const res = await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: user.id, role: 'divisi' });
  });

  it('memutus akses akun yang dinonaktifkan meski token masih berlaku', async () => {
    const { user, token } = await loginAs('hrd');
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
    expect((await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`)).status).toBe(401);
  });

  it('menolak peran yang tidak berhak dengan 403', async () => {
    for (const role of ['divisi', 'sekolah']) {
      const { token } = await loginAs(role);
      const res = await api().get('/api/v1/settings').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
    }
    const { token } = await loginAs('hrd');
    expect((await api().get('/api/v1/settings').set('Authorization', `Bearer ${token}`)).status).toBe(200);
  });
});

describe('POST /auth/refresh dan /auth/logout', () => {
  it('merotasi refresh token: token lama tidak bisa dipakai lagi', async () => {
    const { cookie } = await loginAs('hrd');
    const first = await api().post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(first.status).toBe(200);
    expect(first.body.data.accessToken).toBeTruthy();
    expect(refreshCookieValue(first.headers['set-cookie'])).not.toBe(refreshCookieValue(cookie));
    const reused = await api().post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(reused.status).toBe(401);
    const next = await api().post('/api/v1/auth/refresh').set('Cookie', first.headers['set-cookie']);
    expect(next.status).toBe(200);
  });

  it('mencabut semua sesi jika token lama dipakai lagi setelah jendela rotasi', async () => {
    const { user, cookie } = await loginAs('hrd');
    const rotated = await api().post('/api/v1/auth/refresh').set('Cookie', cookie);
    await prisma.refreshToken.update({
      where: { tokenHash: hashToken(refreshCookieValue(cookie)) },
      data: { revokedAt: new Date(Date.now() - 60 * 1000) },
    });
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', rotated.headers['set-cookie'])).status).toBe(401);
    expect(await prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
  });

  it('logout mencabut refresh token dan menghapus cookie', async () => {
    const { cookie } = await loginAs('hrd');
    const res = await api().post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie'][0]).toMatch(/epkl_refresh=;/);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('menolak refresh tanpa cookie', async () => {
    expect((await api().post('/api/v1/auth/refresh')).status).toBe(401);
  });
});

describe('lupa dan atur ulang kata sandi', () => {
  const tokenFromOutbox = async (email) => {
    const row = await prisma.notificationOutbox.findFirst({ where: { recipient: email }, orderBy: { id: 'desc' } });
    return { row, token: row.body.match(/token=([\w-]+)/)[1] };
  };

  it('memberi jawaban yang sama untuk email terdaftar dan tidak terdaftar', async () => {
    const user = await createUser('hrd');
    const known = await api().post('/api/v1/auth/forgot-password').send({ email: user.email });
    const unknown = await api().post('/api/v1/auth/forgot-password').send({ email: 'tidak.ada@uji.test' });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body.message).toBe(unknown.body.message);
    expect(await prisma.notificationOutbox.count()).toBe(1);
  });

  it('mengirim email lewat outbox dan token hanya bisa dipakai sekali', async () => {
    const user = await createUser('hrd');
    const { cookie } = await loginAs('hrd', { email: 'kedua@uji.test' });
    await api().post('/api/v1/auth/forgot-password').send({ email: user.email });
    const { row, token } = await tokenFromOutbox(user.email);
    expect(row.payload.sensitive).toBe(true);
    expect(await prisma.secureToken.findFirst({ where: { tokenHash: token } })).toBeNull();

    const reset = await api().post('/api/v1/auth/reset-password').send({ token, password: 'kata-sandi-baru-99' });
    expect(reset.status).toBe(200);
    // Kata sandi tersimpan langsung membuka sesi baru, jadi pengguna tidak perlu masuk ulang.
    expect(reset.body.data.user.email).toBe(user.email);
    expect((await api().get('/api/v1/auth/me').set(authHeader(reset.body.data.accessToken))).status).toBe(200);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', reset.headers['set-cookie'])).status).toBe(200);
    const again = await api().post('/api/v1/auth/reset-password').send({ token, password: 'kata-sandi-lain-99' });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('TOKEN_INVALID');

    expect((await api().post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD })).status).toBe(401);
    expect((await api().post('/api/v1/auth/login').send({ email: user.email, password: 'kata-sandi-baru-99' })).status).toBe(200);
    expect(await prisma.auditLog.count({ where: { entity: 'users', entityId: user.id, action: 'reset_password' } })).toBe(1);
    // Sesi pengguna lain tidak ikut tercabut.
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(200);
  });

  it('tidak membuka sesi untuk akun yang masih menunggu persetujuan HRD', async () => {
    const user = await createUser('sekolah', { approvedAt: null });
    await api().post('/api/v1/auth/forgot-password').send({ email: user.email });
    const { token } = await tokenFromOutbox(user.email);
    const reset = await api().post('/api/v1/auth/reset-password').send({ token, password: 'kata-sandi-baru-99' });
    expect(reset.status).toBe(200);
    expect(reset.body.data).toBeNull();
    expect(reset.headers['set-cookie']).toBeUndefined();
  });

  it('permintaan baru membatalkan tautan sebelumnya', async () => {
    const user = await createUser('hrd');
    await api().post('/api/v1/auth/forgot-password').send({ email: user.email });
    const { token: oldToken } = await tokenFromOutbox(user.email);
    await api().post('/api/v1/auth/forgot-password').send({ email: user.email });
    const res = await api().post('/api/v1/auth/reset-password').send({ token: oldToken, password: 'kata-sandi-baru-99' });
    expect(res.status).toBe(400);
  });

  it('menolak token kedaluwarsa', async () => {
    const user = await createUser('hrd');
    await api().post('/api/v1/auth/forgot-password').send({ email: user.email });
    const { token } = await tokenFromOutbox(user.email);
    await prisma.secureToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await api().post('/api/v1/auth/reset-password').send({ token, password: 'kata-sandi-baru-99' })).status).toBe(400);
  });
});
