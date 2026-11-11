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

// Hapus pengguna permanen (2026-11-11): hanya akun tanpa jejak kerja; penonaktifan tetap untuk akun berdata.
describe('hapus pengguna permanen', () => {
  it('akun tanpa jejak terhapus beserta sesinya; audit lama tetap dengan pelaku kosong; masuk Google lagi mulai dari awal', async () => {
    const admin = await loginAs('admin');
    const target = await loginAs('pemohon');
    await prisma.auditLog.create({ data: { entity: 'users', entityId: target.user.id, action: 'update', userId: target.user.id } });
    const res = await api().delete(`/api/v1/users/${target.user.id}`).set(auth(admin.token));
    expect(res.status).toBe(200);
    expect(await prisma.user.findUnique({ where: { id: target.user.id } })).toBeNull();
    expect(await prisma.refreshToken.count({ where: { userId: target.user.id } })).toBe(0);
    expect((await api().get('/api/v1/auth/me').set(auth(target.token))).status).toBe(401);
    const logs = await prisma.auditLog.findMany({ where: { entity: 'users', entityId: target.user.id }, orderBy: { id: 'asc' } });
    expect(logs.map((l) => [l.action, l.userId])).toEqual([['update', null], ['delete', admin.user.id]]);
    expect(logs[1].oldValue).toMatchObject({ email: target.user.email, role: 'pemohon' });

    const { loginWithGoogle } = await import('../src/modules/auth/auth.service.js');
    const session = await loginWithGoogle({ email: target.user.email, name: 'Akun Baru' }, {});
    expect(session.user).toMatchObject({ role: 'pemohon', name: 'Akun Baru' });
    expect(session.user.id).not.toBe(target.user.id);
  });

  it('akun mahasiswa tanpa lamaran: profil dan berkas pribadinya ikut terhapus', async () => {
    const admin = await loginAs('admin');
    const mhs = await loginAs('mahasiswa');
    const school = await prisma.school.create({ data: { name: 'Universitas Hapus', type: 'universitas' } });
    const major = await prisma.major.create({ data: { name: 'Teknik Hapus' } });
    const file = (category) => prisma.file.create({ data: { originalName: `${category}.pdf`, storedPath: `uji/${category}-hapus.pdf`, mime: 'application/pdf', size: 1, sha256: 'x'.repeat(64), category, uploadedBy: mhs.user.id } });
    const cv = await file('cv');
    const ktm = await file('ktm');
    await prisma.studentProfile.create({ data: { userId: mhs.user.id, nim: '123456', schoolId: school.id, majorId: major.id, jenjang: 's1', semester: 5, phone: '0812', cvFileId: cv.id, ktmFileId: ktm.id, aktifDinyatakanAt: new Date() } });
    expect((await api().delete(`/api/v1/users/${mhs.user.id}`).set(auth(admin.token))).status).toBe(200);
    expect(await prisma.studentProfile.count()).toBe(0);
    expect(await prisma.file.count({ where: { id: { in: [cv.id, ktm.id] } } })).toBe(0);
  });

  it('akun berjejak ditolak dengan alasannya, juga bila jejaknya di perusahaan lain; nonaktif tetap bisa', async () => {
    const admin = await loginAs('admin');
    const bmi = await prisma.company.findUnique({ where: { kode: 'bmi' } });
    const division = await prisma.division.create({ data: { name: 'Divisi BMI', companyId: bmi.id } });
    const pic = await loginAs('divisi', { divisionId: division.id, companyId: bmi.id });
    await prisma.placementRequest.create({ data: { companyId: bmi.id, divisionId: division.id, picUserId: pic.user.id, jumlah: 1, jenis: 'rutin' } });
    const res = await api().delete(`/api/v1/users/${pic.user.id}`).set(auth(admin.token));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('USER_HAS_HISTORY');
    expect(res.body.message).toContain('kebutuhan PKL');
    expect(res.body.message).toContain('Nonaktifkan');
    expect(await prisma.user.count({ where: { id: pic.user.id } })).toBe(1);
    // Akun Divisi BMI diubah saat admin memilih perusahaan BMI (divisinya milik BMI).
    expect((await api().patch(`/api/v1/users/${pic.user.id}`).set(auth(admin.token)).set('X-Company', 'bmi').send({ isActive: false })).status).toBe(200);
  });

  it('admin tidak bisa menghapus dirinya sendiri; hanya admin yang bisa menghapus', async () => {
    const admin = await loginAs('admin');
    const hrd = await loginAs('hrd');
    expect((await api().delete(`/api/v1/users/${admin.user.id}`).set(auth(admin.token))).status).toBe(409);
    expect((await api().delete(`/api/v1/users/${admin.user.id}`).set(auth(hrd.token))).status).toBe(403);
    expect((await api().delete('/api/v1/users/999999').set(auth(admin.token))).status).toBe(404);
  });
});
