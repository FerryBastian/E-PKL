import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { api, createSchool, createUser, resetDb } from './helpers.js';

const CLIENT = { clientId: 'client-uji.apps.googleusercontent.com', clientSecret: 'rahasia-uji' };
const original = env.google;

beforeEach(async () => {
  await resetDb();
  env.google = CLIENT;
});
afterEach(() => {
  env.google = original;
  vi.restoreAllMocks();
});

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const idToken = (claims) => `${encode({ alg: 'RS256' })}.${encode(claims)}.tanda-tangan`;

// Memulai login, lalu memalsukan jawaban endpoint token Google untuk akun email tertentu.
async function start(redirect) {
  const res = await api().get('/api/v1/auth/google').query(redirect ? { redirect } : {});
  const location = new URL(res.headers.location);
  const cookie = res.headers['set-cookie'];
  const saved = JSON.parse(decodeURIComponent(cookie[0].split(';')[0].split('=')[1]));
  return { res, location, cookie, saved };
}
function mockGoogle(saved, claims = {}) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
    id_token: idToken({
      iss: 'https://accounts.google.com', aud: CLIENT.clientId, exp: Math.floor(Date.now() / 1000) + 300, nonce: saved.nonce,
      email_verified: true, email: 'Siswa.Baru@Gmail.com', name: 'Siswa Baru', ...claims,
    }),
  }), { status: 200 }));
}
const callback = (flow, query = {}) => api().get('/api/v1/auth/google/callback')
  .query({ state: flow.saved.state, code: 'kode-uji', ...query })
  .set('Cookie', flow.cookie);
const reason = (res) => new URL(res.headers.location).searchParams.get('alasan');

describe('masuk dengan Google', () => {
  it('opsi login menyebut Google aktif hanya bila client ID dan secret diisi', async () => {
    expect((await api().get('/api/v1/auth/options')).body.data).toEqual({ google: true });
    env.google = { clientId: '', clientSecret: '' };
    expect((await api().get('/api/v1/auth/options')).body.data).toEqual({ google: false });
    const res = await api().get('/api/v1/auth/google');
    expect(res.status).toBe(302);
    expect(reason(res)).toBe('google-belum-aktif');
  });

  it('mengarahkan ke Google dengan redirect URI, state, dan nonce; parameter redirect luar diabaikan', async () => {
    const flow = await start('//situs-lain.test/curang');
    expect(flow.location.origin).toBe('https://accounts.google.com');
    expect(flow.location.searchParams.get('client_id')).toBe(CLIENT.clientId);
    expect(flow.location.searchParams.get('redirect_uri')).toBe(`${env.appBaseUrl}/api/v1/auth/google/callback`);
    expect(flow.location.searchParams.get('scope')).toBe('openid email profile');
    expect(flow.location.searchParams.get('state')).toBe(flow.saved.state);
    expect(flow.location.searchParams.get('nonce')).toBe(flow.saved.nonce);
    expect(flow.saved.redirect).toBeNull();
    expect(flow.cookie[0]).toMatch(/HttpOnly/);
    expect(flow.cookie[0]).toMatch(/SameSite=Lax/);
  });

  it('email baru dibuatkan akun siswa terverifikasi lalu langsung masuk', async () => {
    const flow = await start('/pengajuan-saya');
    const fetchMock = mockGoogle(flow.saved);
    const res = await callback(flow);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${env.appBaseUrl}/pengajuan-saya`);
    expect(String(fetchMock.mock.calls[0][1].body)).toContain('client_secret=rahasia-uji');

    const user = await prisma.user.findUnique({ where: { email: 'siswa.baru@gmail.com' } });
    expect(user).toMatchObject({ role: 'siswa', name: 'Siswa Baru', isActive: true });
    expect(user.emailVerifiedAt).not.toBeNull();
    expect(await prisma.auditLog.count({ where: { entity: 'users', entityId: user.id, action: 'create' } })).toBe(1);

    const refresh = await api().post('/api/v1/auth/refresh').set('Cookie', res.headers['set-cookie']);
    expect(refresh.status).toBe(200);
    expect(refresh.body.data.user.email).toBe('siswa.baru@gmail.com');
  });

  it('akun sekolah yang sudah disetujui masuk ke berandanya', async () => {
    const school = await createSchool();
    await createUser('sekolah', { email: 'bkk@smk.test', schoolId: school.id });
    const flow = await start();
    mockGoogle(flow.saved, { email: 'bkk@smk.test' });
    const res = await callback(flow);
    expect(res.headers.location).toBe(`${env.appBaseUrl}/beranda`);
    expect(await prisma.user.count({ where: { role: 'siswa' } })).toBe(0);
  });

  it('akun sekolah yang belum diverifikasi: email ditandai terverifikasi, HRD diberi tahu, tetap menunggu persetujuan', async () => {
    const school = await createSchool();
    await createUser('hrd', { email: 'hrd@uji.test' });
    const pending = await createUser('sekolah', { email: 'baru@smk.test', schoolId: school.id, emailVerifiedAt: null, approvedAt: null });
    const flow = await start();
    mockGoogle(flow.saved, { email: 'baru@smk.test' });
    const res = await callback(flow);
    expect(reason(res)).toBe('google-menunggu');
    expect(res.headers['set-cookie']?.some((c) => c.startsWith('epkl_refresh=') && !c.startsWith('epkl_refresh=;'))).toBeFalsy();
    expect((await prisma.user.findUnique({ where: { id: pending.id } })).emailVerifiedAt).not.toBeNull();
    expect(await prisma.notificationOutbox.count({ where: { recipient: 'hrd@uji.test' } })).toBe(1);
  });

  it('akun staf dan akun nonaktif tidak bisa masuk lewat Google', async () => {
    await createUser('hrd', { email: 'hrd@uji.test' });
    await createUser('siswa', { email: 'nonaktif@uji.test', isActive: false });
    let flow = await start();
    mockGoogle(flow.saved, { email: 'hrd@uji.test' });
    expect(reason(await callback(flow))).toBe('google-staf');
    vi.restoreAllMocks();
    flow = await start();
    mockGoogle(flow.saved, { email: 'nonaktif@uji.test' });
    expect(reason(await callback(flow))).toBe('google-nonaktif');
  });

  it('menolak state yang tidak cocok, pembatalan, nonce salah, dan email yang belum diverifikasi Google', async () => {
    let flow = await start();
    const fetchMock = mockGoogle(flow.saved);
    expect(reason(await callback(flow, { state: 'state-palsu' }))).toBe('google-gagal');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(reason(await callback(flow, { error: 'access_denied' }))).toBe('google-batal');

    vi.restoreAllMocks();
    flow = await start();
    mockGoogle(flow.saved, { nonce: 'nonce-lain' });
    expect(reason(await callback(flow))).toBe('google-gagal');

    vi.restoreAllMocks();
    flow = await start();
    mockGoogle(flow.saved, { email_verified: false });
    expect(reason(await callback(flow))).toBe('google-gagal');
    expect(await prisma.user.count()).toBe(0);
  });
});
