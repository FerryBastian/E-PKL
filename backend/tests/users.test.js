import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { api, auth, loginAs, resetDb } from './helpers.js';

beforeEach(resetDb);

const tokenFromOutbox = async (email) => {
  const row = await prisma.notificationOutbox.findFirst({ where: { recipient: email }, orderBy: { id: 'desc' } });
  return { row, token: row.body.match(/token=([\w-]+)/)[1] };
};

describe('kelola pengguna (admin)', () => {
  it('akun baru menerima tautan untuk membuat kata sandi, lalu bisa masuk', async () => {
    const { token } = await loginAs('admin');
    const res = await api().post('/api/v1/users').set(auth(token))
      .send({ name: 'Bu Sri', email: 'Sri@SMKuji.test', role: 'hrd' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ email: 'sri@smkuji.test', role: 'hrd', emailVerifiedAt: null });
    expect(res.body.data.passwordHash).toBeUndefined();

    const { row, token: link } = await tokenFromOutbox('sri@smkuji.test');
    expect(row.subject).toBe('Akun E-PKL Anda sudah dibuat');
    expect(row.payload.sensitive).toBe(true);

    expect((await api().post('/api/v1/auth/reset-password').send({ token: link, password: 'sandi-sekolah-1' })).status).toBe(200);
    const login = await api().post('/api/v1/auth/login').send({ email: 'sri@smkuji.test', password: 'sandi-sekolah-1' });
    expect(login.status).toBe(200);
    expect((await prisma.user.findUnique({ where: { email: 'sri@smkuji.test' } })).emailVerifiedAt).toBeInstanceOf(Date);
  });

  it('peran divisi wajib divisi, peran sekolah dan pemohon tidak dibuat admin, email unik', async () => {
    const { token } = await loginAs('admin');
    for (const role of ['sekolah', 'pemohon']) {
      expect((await api().post('/api/v1/users').set(auth(token)).send({ name: 'A', email: 'a@uji.test', role })).status).toBe(400);
    }
    const noDivision = await api().post('/api/v1/users').set(auth(token)).send({ name: 'A', email: 'a@uji.test', role: 'divisi' });
    expect(noDivision.status).toBe(400);
    expect(noDivision.body.error.details[0]).toEqual({ field: 'divisionId', message: 'Pilih divisi untuk akun Divisi.' });
    const division = await prisma.division.create({ data: { name: 'Produksi' } });
    const ok = await api().post('/api/v1/users').set(auth(token)).send({ name: 'A', email: 'a@uji.test', role: 'divisi', divisionId: division.id, schoolId: 99 });
    expect(ok.status).toBe(201);
    expect(ok.body.data).toMatchObject({ divisionId: division.id, schoolId: null });
    const dup = await api().post('/api/v1/users').set(auth(token)).send({ name: 'B', email: 'A@uji.test', role: 'hrd' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.details[0].field).toBe('email');
  });

  it('akun divisi bisa terikat workshop di divisinya, dan profilnya membawa workshop itu', async () => {
    const { token } = await loginAs('admin');
    const division = await prisma.division.create({ data: { name: 'Produksi' } });
    const other = await prisma.division.create({ data: { name: 'Maintenance' } });
    const workshop = await prisma.workshop.create({ data: { divisionId: division.id, name: 'WS Perakitan' } });
    const foreign = await prisma.workshop.create({ data: { divisionId: other.id, name: 'WS Mekanik' } });

    const wrong = await api().post('/api/v1/users').set(auth(token))
      .send({ name: 'Pak Budi', email: 'budi@uji.test', role: 'divisi', divisionId: division.id, workshopId: foreign.id });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.details[0]).toEqual({ field: 'workshopId', message: 'Pilih workshop aktif di divisi akun ini.' });

    const ok = await api().post('/api/v1/users').set(auth(token))
      .send({ name: 'Pak Budi', email: 'budi@uji.test', role: 'divisi', divisionId: division.id, workshopId: workshop.id });
    expect(ok.status).toBe(201);
    expect(ok.body.data.workshop).toEqual({ id: workshop.id, name: 'WS Perakitan' });

    // Pindah divisi tanpa memilih workshop: workshop lama dilepas, bukan ditolak.
    const moved = await api().patch(`/api/v1/users/${ok.body.data.id}`).set(auth(token)).send({ divisionId: other.id });
    expect(moved.status).toBe(200);
    expect(moved.body.data).toMatchObject({ divisionId: other.id, workshopId: null, workshop: null });

    const pic = await loginAs('divisi', { divisionId: division.id, workshopId: workshop.id });
    const me = await api().get('/api/v1/auth/me').set(auth(pic.token));
    expect(me.body.data).toMatchObject({ division: { id: division.id }, workshop: { id: workshop.id, name: 'WS Perakitan' } });
  });

  it('menonaktifkan akun mencabut sesinya dan tercatat di audit log', async () => {
    const admin = await loginAs('admin');
    const target = await loginAs('hrd');
    const res = await api().patch(`/api/v1/users/${target.user.id}`).set(auth(admin.token)).send({ isActive: false });
    expect(res.body.data.isActive).toBe(false);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', target.cookie)).status).toBe(401);
    const log = await prisma.auditLog.findFirst({ where: { entity: 'users', entityId: target.user.id, action: 'update' } });
    expect(log.oldValue.isActive).toBe(true);
    expect(log.newValue.isActive).toBe(false);
    expect((await api().post(`/api/v1/users/${target.user.id}/password-link`).set(auth(admin.token))).status).toBe(409);
  });

  it('admin tidak bisa menurunkan peran atau menonaktifkan dirinya sendiri', async () => {
    const { user, token } = await loginAs('admin');
    expect((await api().patch(`/api/v1/users/${user.id}`).set(auth(token)).send({ role: 'hrd' })).status).toBe(400);
    expect((await api().patch(`/api/v1/users/${user.id}`).set(auth(token)).send({ isActive: false })).status).toBe(400);
  });

  it('HRD tidak bisa mengelola pengguna; daftar bisa difilter peran', async () => {
    const hrd = await loginAs('hrd');
    expect((await api().get('/api/v1/users').set(auth(hrd.token))).status).toBe(403);
    const admin = await loginAs('admin');
    const res = await api().get('/api/v1/users?role=hrd').set(auth(admin.token));
    expect(res.body.data.map((u) => u.role)).toEqual(['hrd']);
  });
});
