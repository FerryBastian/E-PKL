import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { api, auth, companyId, createUser, loginAs, resetDb } from './helpers.js';

// Login karyawan lewat DBIS dan pemetaan jabatan ke role (2026-11-13), memakai karyawan contoh mode mock.
beforeEach(resetDb);
const SANDI = 'sandi-karyawan-uji';
const masuk = (username, password = SANDI) => api().post('/api/v1/auth/login').send({ email: username, password });
const mapping = (token, body) => api().post('/api/v1/job-mappings').set(auth(token)).send(body);

describe('login karyawan DBIS', () => {
  it('jabatan yang belum dipetakan ditolak dan tercatat; setelah dipetakan karyawan masuk dengan divisi dari DBIS', async () => {
    const admin = await loginAs('admin');
    const denied = await masuk('budi.welding');
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('NO_ACCESS');
    expect(denied.body.message).toBe('Jabatan Anda di DBIS (Supervisor Produksi) belum punya akses ke DIIP. Hubungi superadmin DIIP.');
    const listed = await api().get('/api/v1/job-mappings').set(auth(admin.token));
    expect(listed.body.data).toEqual([expect.objectContaining({ jabatan: 'Supervisor Produksi', role: null, jumlahAkun: 0 })]);

    const welding = await prisma.division.create({ data: { name: 'WELDING', companyId: await companyId('dtech') } });
    await api().patch(`/api/v1/job-mappings/${listed.body.data[0].id}`).set(auth(admin.token)).send({ role: 'divisi' });
    const ok = await masuk('Budi.Welding');
    expect(ok.status).toBe(200);
    expect(ok.body.data.user).toMatchObject({ role: 'divisi', name: 'Budi Santoso', division: { id: welding.id }, workshop: { name: 'Workshop Bener' }, company: { kode: 'dtech' } });
    // Workshop baru dari DBIS ditulis tidak huruf besar semua (2026-11-20).
    expect((await prisma.division.findUnique({ where: { id: welding.id } })).dbisId).toBe('DT-WELD');
    const user = await prisma.user.findUnique({ where: { dbisId: 'DT-1002' } });
    expect(user).toMatchObject({ jabatan: 'Supervisor Produksi', roleManual: false, email: 'budi.santoso@karyawan.test', dbisUsername: 'budi.welding', dbisDivisi: 'WELDING' });
    expect((await api().get('/api/v1/job-mappings').set(auth(admin.token))).body.data[0].jumlahAkun).toBe(1);
  });

  it('kata sandi salah ditolak; email tetap masuk lewat akun DIIP; karyawan perusahaan lain masuk ke perusahaannya', async () => {
    const admin = await loginAs('admin');
    await mapping(admin.token, { jabatan: 'staff hrd', role: 'hrd' });
    expect((await masuk('maya.hrd', 'salah')).status).toBe(401);
    expect((await masuk('tidak.ada')).status).toBe(401);
    const bmi = await masuk('sari.hrd');
    expect(bmi.body.data.user).toMatchObject({ role: 'hrd', company: { kode: 'bmi' }, division: null });
    // HRD tidak terikat divisi di DIIP, tetapi divisi DBIS-nya tetap tercatat untuk daftar Pengguna (2026-11-18).
    expect(await prisma.user.findUnique({ where: { dbisId: 'BM-2001' } })).toMatchObject({ divisionId: null, dbisUsername: 'sari.hrd', dbisDivisi: 'HRD' });
    const staff = await createUser('hrd', { email: 'hrd.lama@uji.test' });
    expect((await masuk(staff.email, 'kata-sandi-uji-123')).status).toBe(200);
  });

  it('akun staf buatan superadmin dengan email yang sama ditautkan dan rolenya tetap manual', async () => {
    await loginAs('admin');
    const manual = await createUser('hrd', { email: 'rina.kusuma@karyawan.test', companyId: await companyId('dtech') });
    const res = await masuk('rina.design');
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: manual.id, role: 'hrd' });
    expect(await prisma.user.findUnique({ where: { id: manual.id } })).toMatchObject({ dbisId: 'DT-1003', jabatan: 'Kepala Divisi', roleManual: true });
  });

  it('mengubah pemetaan langsung mengubah role karyawan; mencabut akses mencabut sesinya; role manual tidak ikut', async () => {
    const admin = await loginAs('admin');
    const created = await mapping(admin.token, { jabatan: 'Staff HRD', role: 'hrd' });
    const row = created.body.data.find((m) => m.jabatan === 'Staff HRD');
    const session = await masuk('maya.hrd');
    expect(session.body.data.user.role).toBe('hrd');
    const maya = await prisma.user.findUnique({ where: { dbisId: 'DT-1001' } });

    await api().patch(`/api/v1/job-mappings/${row.id}`).set(auth(admin.token)).send({ role: 'divisi' });
    expect((await prisma.user.findUnique({ where: { id: maya.id } })).role).toBe('divisi');
    await api().patch(`/api/v1/job-mappings/${row.id}`).set(auth(admin.token)).send({ role: null });
    expect(await prisma.refreshToken.count({ where: { userId: maya.id, revokedAt: null } })).toBe(0);
    expect((await masuk('maya.hrd')).status).toBe(403);

    // Superadmin mengatur role akun ini sendiri: tidak lagi mengikuti jabatan, lalu bisa dikembalikan.
    await api().patch(`/api/v1/users/${maya.id}`).set({ ...auth(admin.token), 'X-Company': 'dtech' }).send({ role: 'hrd' });
    expect(await prisma.user.findUnique({ where: { id: maya.id } })).toMatchObject({ role: 'hrd', roleManual: true });
    expect((await masuk('maya.hrd')).status).toBe(200);
    const back = await api().patch(`/api/v1/users/${maya.id}`).set({ ...auth(admin.token), 'X-Company': 'dtech' }).send({ ikutiJabatan: true });
    expect(back.status).toBe(400);
    expect(back.body.error.details[0].message).toBe('Jabatan Staff HRD belum diberi akses di Pemetaan jabatan.');
  });

  it('hanya superadmin yang mengatur pemetaan; jabatan ganda ditolak', async () => {
    const admin = await loginAs('admin');
    const hrd = await loginAs('hrd');
    expect((await api().get('/api/v1/job-mappings').set(auth(hrd.token))).status).toBe(403);
    expect((await mapping(admin.token, { jabatan: 'Kepala Divisi', role: 'divisi' })).status).toBe(201);
    const dup = await mapping(admin.token, { jabatan: 'kepala divisi', role: 'hrd' });
    expect(dup.status).toBe(409);
    expect((await mapping(admin.token, { jabatan: 'Direktur', role: 'admin' })).status).toBe(400);
  });

  it('opsi login menyebut login karyawan tersedia', async () => {
    expect((await api().get('/api/v1/auth/options')).body.data).toMatchObject({ dbis: true });
  });
});

// Kolom daftar Pengguna seperti Kelola Akun E-PROC (2026-11-18).
describe('daftar pengguna untuk karyawan DBIS', () => {
  it('memuat username dan divisi DBIS, bisa dicari lewat username, dan yang belum pernah masuk selalu di bawah', async () => {
    const admin = await loginAs('admin');
    await mapping(admin.token, { jabatan: 'staff hrd', role: 'hrd' });
    expect((await masuk('maya.hrd')).status).toBe(200);
    const users = (query) => api().get('/api/v1/users').query(query).set(auth(admin.token));

    const found = await users({ search: 'maya.h' });
    expect(found.body.data).toEqual([expect.objectContaining({ name: 'Maya Lestari', dbisUsername: 'maya.hrd', dbisDivisi: 'HRD', jabatan: 'Staff HRD' })]);

    const never = await createUser('hrd', { email: 'belum.masuk@uji.test', companyId: await companyId('dtech') });
    await prisma.user.update({ where: { id: never.id }, data: { lastLoginAt: null } });
    for (const sort of ['-lastLoginAt', 'lastLoginAt']) {
      const rows = (await users({ sort, limit: 100 })).body.data;
      expect(rows.at(-1).id, sort).toBe(never.id);
      expect(rows.slice(0, -1).every((r) => r.lastLoginAt), sort).toBe(true);
    }
  });
});
