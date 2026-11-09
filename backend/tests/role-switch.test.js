import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { api, auth, createUser, loginAs, resetDb } from './helpers.js';

const original = env.roleSwitchEnabled;
beforeEach(async () => {
  await resetDb();
  env.roleSwitchEnabled = true;
});
afterEach(() => { env.roleSwitchEnabled = original; });

async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const superadmin = await loginAs('admin', { canSwitchRole: true, name: 'Superadmin Demo' });
  const hrd = await createUser('hrd', { name: 'HRD Contoh' });
  const divisi = await createUser('divisi', { name: 'Divisi Contoh', divisionId: division.id });
  const sekolah = await createUser('pemohon', { name: 'Sekolah Contoh' });
  const nonaktif = await createUser('hrd', { name: 'HRD Nonaktif', isActive: false });
  const belumVerifikasi = await createUser('pemohon', { name: 'Sekolah Belum Verifikasi', emailVerifiedAt: null });
  const superLain = await createUser('admin', { canSwitchRole: true, name: 'Superadmin Lain' });
  await createUser('pemohon', { name: 'Siswa Aktif' });
  const siswaBelumAktif = await createUser('pemohon', { name: 'Siswa Belum Buat Sandi', emailVerifiedAt: null });
  return { division, superadmin, hrd, divisi, sekolah, nonaktif, belumVerifikasi, superLain, siswaBelumAktif };
}
const switchTo = (session, userId) => api().post('/api/v1/auth/switch').set(auth(session.token)).set('Cookie', session.cookie).send({ userId });
const asSession = (res) => ({ token: res.body.data.accessToken, cookie: res.headers['set-cookie'] });

describe('peralihan akun superadmin demo', () => {
  it('login superadmin memuat info peralihan dan daftar akun tujuan yang bisa dipakai', async () => {
    const ctx = await setup();
    const me = await api().get('/api/v1/auth/me').set(auth(ctx.superadmin.token));
    expect(me.body.data.roleSwitch).toEqual({ actor: { id: ctx.superadmin.user.id, name: 'Superadmin Demo' }, active: false });
    const targets = await api().get('/api/v1/auth/switch-targets').set(auth(ctx.superadmin.token));
    expect(targets.body.data.map((u) => u.name).sort()).toEqual(['Divisi Contoh', 'HRD Contoh', 'Sekolah Contoh', 'Siswa Aktif']);
    expect(targets.body.data.find((u) => u.role === 'divisi').division.name).toBe('Produksi');
    // HRD dan Divisi membawa perusahaannya supaya akun DTECH dan BMI yang berperan sama bisa dibedakan.
    expect(targets.body.data.find((u) => u.role === 'hrd').company).toMatchObject({ kode: 'dtech', namaSingkat: 'DTECH' });
    expect(targets.body.data.find((u) => u.role === 'pemohon').company).toBeNull();
  });

  it('beralih ke Divisi: akses dan scoping ikut akun tujuan, bertahan setelah refresh, lalu kembali', async () => {
    const ctx = await setup();
    const res = await switchTo(ctx.superadmin, ctx.divisi.id);
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: ctx.divisi.id, role: 'divisi', roleSwitch: { actor: { name: 'Superadmin Demo' }, active: true } });
    const asDivisi = asSession(res);
    expect((await api().get('/api/v1/dashboard/summary').set(auth(asDivisi.token))).status).toBe(403);
    expect((await api().get('/api/v1/requests').set(auth(asDivisi.token))).status).toBe(200);

    const refreshed = await api().post('/api/v1/auth/refresh').set('Cookie', asDivisi.cookie);
    expect(refreshed.body.data.user).toMatchObject({ role: 'divisi', roleSwitch: { active: true } });

    // Dari akun Divisi langsung ke HRD tanpa kembali dulu.
    const toHrd = await switchTo(asSession(refreshed), ctx.hrd.id);
    expect(toHrd.body.data.user).toMatchObject({ role: 'hrd', roleSwitch: { active: true } });

    const back = await switchTo(asSession(toHrd), ctx.superadmin.user.id);
    expect(back.body.data.user).toMatchObject({ id: ctx.superadmin.user.id, role: 'admin', roleSwitch: { active: false } });
    const logs = await prisma.auditLog.findMany({ where: { entity: 'users', action: { startsWith: 'switch' } }, orderBy: { id: 'asc' } });
    expect(logs.map((l) => [l.action, l.entityId, l.userId])).toEqual([
      ['switch_account', ctx.divisi.id, ctx.superadmin.user.id],
      ['switch_account', ctx.hrd.id, ctx.superadmin.user.id],
      ['switch_back', ctx.superadmin.user.id, ctx.superadmin.user.id],
    ]);
  });

  it('sesi lama dicabut saat beralih', async () => {
    const ctx = await setup();
    await switchTo(ctx.superadmin, ctx.hrd.id);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', ctx.superadmin.cookie)).status).toBe(401);
  });

  it('menolak akun tujuan nonaktif, belum verifikasi, dan superadmin lain', async () => {
    const ctx = await setup();
    for (const target of [ctx.nonaktif, ctx.belumVerifikasi, ctx.superLain, ctx.siswaBelumAktif]) {
      expect((await switchTo(ctx.superadmin, target.id)).status).toBe(404);
    }
  });

  it('akun biasa tidak bisa beralih', async () => {
    const hrd = await loginAs('hrd');
    const other = await createUser('divisi');
    expect((await api().get('/api/v1/auth/switch-targets').set(auth(hrd.token))).status).toBe(403);
    expect((await switchTo(hrd, other.id)).status).toBe(403);
    expect((await api().get('/api/v1/auth/me').set(auth(hrd.token))).body.data.roleSwitch).toBeNull();
  });

  it('flag mati: superadmin tidak bisa beralih dan token peralihan yang masih ada ditolak', async () => {
    const ctx = await setup();
    const asHrd = asSession(await switchTo(ctx.superadmin, ctx.hrd.id));
    env.roleSwitchEnabled = false;
    expect((await api().get('/api/v1/auth/me').set(auth(asHrd.token))).status).toBe(401);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', asHrd.cookie)).status).toBe(401);
    const fresh = await api().post('/api/v1/auth/login').send({ email: ctx.superadmin.user.email, password: 'kata-sandi-uji-123' });
    expect(fresh.body.data.user.roleSwitch).toBeNull();
    expect((await api().get('/api/v1/auth/switch-targets').set(auth(fresh.body.data.accessToken))).status).toBe(403);
  });
});
