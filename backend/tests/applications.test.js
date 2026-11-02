import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { PASSWORD, api, auth, createMou, createSchool, createUser, loginAs, resetDb } from './helpers.js';

const T = today();
const YEAR = T.slice(0, 4);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const d = (s) => new Date(`${s}T00:00:00Z`);

beforeEach(resetDb);

async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const pic = await createUser('divisi', { divisionId: division.id });
  const mesin = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const akuntansi = await prisma.major.create({ data: { name: 'Akuntansi' } });
  const quota = await prisma.placementRequest.create({
    data: {
      nomor: 'REQ-2099-0001', divisionId: division.id, picUserId: pic.id, jumlah: 2, jenis: 'rutin', status: 'dibuka',
      periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 200)), batasPendaftaran: d(addDays(T, 10)), alasan: 'x',
      majors: { create: [{ majorId: mesin.id }] },
    },
  });
  const school = await createSchool({ name: 'SMK Bermou' });
  await createMou(school.id, { tanggalMulai: addDays(T, -10), tanggalBerakhir: addDays(T, 300) });
  const noMou = await createSchool({ name: 'SMK Tanpa Mou' });
  const sekolah = await loginAs('sekolah', { schoolId: school.id });
  return { division, mesin, akuntansi, quota, school, noMou, sekolah };
}

async function uploadSurat(token) {
  const res = await api().post('/api/v1/files').set(auth(token)).field('category', 'surat_pengajuan').attach('file', png, 'surat.png');
  return res.body.data.id;
}

const student = (ctx, extra = {}) => ({ nama: 'Budi', majorId: ctx.mesin.id, nisnNim: '0012345678', email: 'budi@uji.test', phone: '081234567890', ...extra });
const schoolBody = (ctx, suratFileId, students) => ({
  requestId: ctx.quota.id, contactName: 'Bu Guru', contactEmail: 'guru@smk.test', contactPhone: '0811111111', suratFileId, students,
});

describe('registrasi akun sekolah', () => {
  it('daftar, verifikasi email, menunggu persetujuan HRD, lalu bisa masuk', async () => {
    const ctx = await setup();
    const hrd = await loginAs('hrd');
    const body = { schoolId: ctx.school.id, name: 'Pak Admin Sekolah', email: 'tu@bermou.test', phone: '0812 3456 789', password: 'sandi-sekolah-1' };
    expect((await api().post('/api/v1/auth/register-sekolah').send({ ...body, schoolId: ctx.noMou.id })).status).toBe(400);
    expect((await api().post('/api/v1/auth/register-sekolah').send(body)).status).toBe(201);
    expect((await api().post('/api/v1/auth/register-sekolah').send(body)).status).toBe(409);

    const login = () => api().post('/api/v1/auth/login').send({ email: body.email, password: body.password });
    expect((await login()).body.error.code).toBe('EMAIL_NOT_VERIFIED');

    const mail = await prisma.notificationOutbox.findFirst({ where: { recipient: body.email } });
    expect(mail.subject).toBe('Verifikasi email akun sekolah E-PKL');
    const token = mail.body.match(/token=([\w-]+)/)[1];
    expect((await api().post('/api/v1/auth/verify-email').send({ token })).status).toBe(200);
    expect((await api().post('/api/v1/auth/verify-email').send({ token })).status).toBe(400);
    expect((await login()).body.error.code).toBe('ACCOUNT_PENDING');
    expect(await prisma.notificationOutbox.count({ where: { recipient: hrd.user.email, subject: { startsWith: 'Akun sekolah menunggu persetujuan' } } })).toBe(1);

    const pending = await api().get('/api/v1/school-accounts').set(auth(hrd.token));
    expect(pending.body.data).toHaveLength(1);
    expect(pending.body.data[0]).toMatchObject({ email: body.email, school: { name: 'SMK Bermou' } });
    expect((await api().post(`/api/v1/school-accounts/${pending.body.data[0].id}/approve`).set(auth(hrd.token))).status).toBe(200);
    expect((await login()).status).toBe(200);
    expect((await api().get('/api/v1/school-accounts').set(auth(hrd.token))).body.data).toHaveLength(0);
  });

  it('akun yang ditolak tidak bisa masuk dan menerima alasan', async () => {
    const ctx = await setup();
    const hrd = await loginAs('hrd');
    const user = await createUser('sekolah', { schoolId: ctx.school.id, approvedAt: null, email: 'palsu@uji.test' });
    const divisi = await loginAs('divisi');
    expect((await api().post(`/api/v1/school-accounts/${user.id}/reject`).set(auth(divisi.token)).send({ alasan: 'x' })).status).toBe(403);
    expect((await api().post(`/api/v1/school-accounts/${user.id}/reject`).set(auth(hrd.token)).send({})).status).toBe(400);
    expect((await api().post(`/api/v1/school-accounts/${user.id}/reject`).set(auth(hrd.token)).send({ alasan: 'Bukan staf sekolah.' })).status).toBe(200);
    const res = await api().post('/api/v1/auth/login').send({ email: 'palsu@uji.test', password: PASSWORD });
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect((await prisma.notificationOutbox.findFirst({ where: { recipient: 'palsu@uji.test' } })).body).toContain('Bukan staf sekolah.');
  });
});

describe('pendaftaran oleh sekolah', () => {
  it('banyak siswa, nomor registrasi, bukti ke pemohon, tautan status ke setiap siswa', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.sekolah.token);
    const res = await api().post('/api/v1/applications').set(auth(ctx.sekolah.token))
      .send(schoolBody(ctx, fileId, [student(ctx), student(ctx, { nama: 'Siti', nisnNim: '0098765432', email: 'siti@uji.test' })]));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ noRegistrasi: `REG-${YEAR}-0001`, source: 'sekolah', schoolId: ctx.school.id });
    expect(res.body.data.students.map((s) => [s.noRegistrasiPeserta, s.status])).toEqual([
      [`REG-${YEAR}-0001-01`, 'pengajuan_masuk'], [`REG-${YEAR}-0001-02`, 'pengajuan_masuk'],
    ]);

    const receipt = await prisma.notificationOutbox.findFirst({ where: { recipient: 'guru@smk.test' } });
    expect(receipt.subject).toBe(`Pengajuan PKL REG-${YEAR}-0001 diterima`);
    expect(receipt.body).toContain(`Siti (REG-${YEAR}-0001-02)`);
    const links = await prisma.notificationOutbox.findMany({ where: { recipient: { in: ['budi@uji.test', 'siti@uji.test'] }, relatedType: 'application_student' } });
    expect(links).toHaveLength(2);
    expect(links.every((l) => l.payload.sensitive && /\/status\/[\w-]+/.test(l.body))).toBe(true);
    expect(await prisma.secureToken.count({ where: { purpose: 'status_pengajuan' } })).toBe(2);
    expect(await prisma.auditLog.count({ where: { entity: 'applications', action: 'create' } })).toBe(1);
  });

  it('ditolak jika sekolah tidak punya MOU aktif', async () => {
    const ctx = await setup();
    const other = await loginAs('sekolah', { schoolId: ctx.noMou.id });
    const fileId = await uploadSurat(other.token);
    const res = await api().post('/api/v1/applications').set(auth(other.token)).send(schoolBody(ctx, fileId, [student(ctx)]));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MOU_INACTIVE');
    expect(res.body.message).toMatch(/belum memiliki MOU aktif/);
    expect(await prisma.application.count()).toBe(0);
  });

  it('ditolak jika kuota belum dibuka, batas lewat, atau sudah terpenuhi', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.sekolah.token);
    const send = () => api().post('/api/v1/applications').set(auth(ctx.sekolah.token)).send(schoolBody(ctx, fileId, [student(ctx)]));
    await prisma.placementRequest.update({ where: { id: ctx.quota.id }, data: { status: 'disetujui' } });
    expect((await send()).body.error.code).toBe('QUOTA_CLOSED');
    await prisma.placementRequest.update({ where: { id: ctx.quota.id }, data: { status: 'dibuka', batasPendaftaran: d(addDays(T, -1)) } });
    expect((await send()).body.error.code).toBe('QUOTA_CLOSED');
    await prisma.placementRequest.update({ where: { id: ctx.quota.id }, data: { status: 'terpenuhi', batasPendaftaran: d(addDays(T, 5)) } });
    expect((await send()).body.error.code).toBe('QUOTA_FULL');
    await prisma.placementRequest.update({ where: { id: ctx.quota.id }, data: { status: 'dibuka', batasPendaftaran: d(T) } });
    expect((await send()).status).toBe(201);
  });

  it('ditolak jika jurusan tidak sesuai kuota, NISN ganda, atau sudah punya pengajuan aktif', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.sekolah.token);
    const wrongMajor = await api().post('/api/v1/applications').set(auth(ctx.sekolah.token))
      .send(schoolBody(ctx, fileId, [student(ctx, { majorId: ctx.akuntansi.id }), student(ctx, { email: 'lain@uji.test' })]));
    expect(wrongMajor.status).toBe(400);
    expect(wrongMajor.body.error.details).toEqual([
      { field: 'students.0.majorId', message: 'Jurusan tidak dibuka pada kuota ini. Pilih: Teknik Mesin.' },
      { field: 'students.1.nisnNim', message: 'NISN/NIM sama dengan siswa baris 1.' },
    ]);

    expect((await api().post('/api/v1/applications').set(auth(ctx.sekolah.token)).send(schoolBody(ctx, fileId, [student(ctx)]))).status).toBe(201);
    const again = await api().post('/api/v1/applications').set(auth(ctx.sekolah.token)).send(schoolBody(ctx, fileId, [student(ctx)]));
    expect(again.status).toBe(400);
    expect(again.body.error.details[0]).toEqual({ field: 'students.0.nisnNim', message: `Siswa ini sudah punya pengajuan aktif pada kuota yang sama (REG-${YEAR}-0001-01).` });

    await prisma.applicationStudent.updateMany({ data: { status: 'ditolak' } });
    expect((await api().post('/api/v1/applications').set(auth(ctx.sekolah.token)).send(schoolBody(ctx, fileId, [student(ctx)]))).status).toBe(201);
  });

  it('surat harus diunggah akun sekolah yang sama', async () => {
    const ctx = await setup();
    const hrd = await loginAs('hrd');
    const othersFile = await uploadSurat(hrd.token);
    const res = await api().post('/api/v1/applications').set(auth(ctx.sekolah.token)).send(schoolBody(ctx, othersFile, [student(ctx)]));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('suratFileId');
  });

  it('sekolah hanya melihat pengajuannya; HRD melihat semua; divisi tidak punya akses', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.sekolah.token);
    const { body } = await api().post('/api/v1/applications').set(auth(ctx.sekolah.token)).send(schoolBody(ctx, fileId, [student(ctx)]));
    const otherSchool = await createSchool();
    const other = await loginAs('sekolah', { schoolId: otherSchool.id });
    expect((await api().get('/api/v1/applications').set(auth(other.token))).body.meta.total).toBe(0);
    expect((await api().get(`/api/v1/applications/${body.data.id}`).set(auth(other.token))).status).toBe(404);
    expect((await api().get(`/api/v1/applications/${body.data.id}`).set(auth(ctx.sekolah.token))).status).toBe(200);
    const hrd = await loginAs('hrd');
    expect((await api().get('/api/v1/applications').set(auth(hrd.token))).body.meta.total).toBe(1);
    const divisi = await loginAs('divisi');
    expect((await api().get('/api/v1/applications').set(auth(divisi.token))).status).toBe(403);
  });
});

describe('pendaftaran siswa mandiri dan cek status', () => {
  const apply = (ctx, extra = {}) => {
    const fields = { requestId: ctx.quota.id, schoolId: ctx.school.id, ...student(ctx), ...extra };
    let req = api().post('/api/v1/public/applications');
    for (const [key, value] of Object.entries(fields)) req = req.field(key, String(value));
    return req.attach('surat', png, 'surat.png');
  };

  it('tanpa login: nomor registrasi, bukti berisi tautan status, halaman status tanpa data pribadi', async () => {
    const ctx = await setup();
    const res = await apply(ctx);
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ noRegistrasi: `REG-${YEAR}-0001`, noRegistrasiPeserta: `REG-${YEAR}-0001-01`, email: 'budi@uji.test', akun: 'baru' });
    const mail = await prisma.notificationOutbox.findFirst({ where: { recipient: 'budi@uji.test' } });
    expect(mail.payload.sensitive).toBe(true);
    const token = mail.body.match(/\/status\/([\w-]+)/)[1];

    const status = await api().get(`/api/v1/public/status/${token}`);
    expect(status.body.data).toMatchObject({
      noRegistrasiPeserta: `REG-${YEAR}-0001-01`, nama: 'Budi', jurusan: 'Teknik Mesin', sekolah: 'SMK Bermou', status: 'pengajuan_masuk',
      penempatan: { division: 'Produksi', workshop: null }, periodeMulai: addDays(T, 30),
    });
    expect(JSON.stringify(status.body)).not.toMatch(/0012345678|budi@uji\.test|0812/);
    expect((await api().get('/api/v1/public/status/token-palsu-token-palsu-token')).status).toBe(404);
  });

  it('sekolah tanpa MOU ditolak tanpa menyimpan file; file wajib ada', async () => {
    const ctx = await setup();
    const filesBefore = await prisma.file.count();
    const res = await apply(ctx, { schoolId: ctx.noMou.id });
    expect(res.body.error.code).toBe('MOU_INACTIVE');
    expect(await prisma.file.count()).toBe(filesBefore);
    const fields = { requestId: ctx.quota.id, schoolId: ctx.school.id, ...student(ctx) };
    let req = api().post('/api/v1/public/applications');
    for (const [key, value] of Object.entries(fields)) req = req.field(key, String(value));
    const noFile = await req;
    expect(noFile.body.error.details[0].field).toBe('surat');
  });

  it('daftar sekolah publik hanya berisi sekolah ber-MOU aktif', async () => {
    await setup();
    const res = await api().get('/api/v1/public/schools');
    expect(res.body.data.map((s) => s.name)).toEqual(['SMK Bermou']);
    expect(Object.keys(res.body.data[0]).sort()).toEqual(['id', 'name']);
    expect((await api().get('/api/v1/public/upload-rules')).body.data).toEqual({ maxSizeMb: 5, allowedMimes: ['application/pdf', 'image/jpeg', 'image/png'] });
  });
});
