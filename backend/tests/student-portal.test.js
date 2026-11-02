import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createMou, createSchool, createUser, loginAs, resetDb } from './helpers.js';

const T = today();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const d = (s) => new Date(`${s}T00:00:00Z`);
const SANDI = 'sandi-siswa-baru-1';

beforeEach(resetDb);

async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const pic = await createUser('divisi', { divisionId: division.id });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const quota = (nomor) => prisma.placementRequest.create({
    data: {
      nomor, divisionId: division.id, picUserId: pic.id, jumlah: 3, jenis: 'rutin', status: 'dibuka', alasan: 'x',
      periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 200)), batasPendaftaran: d(addDays(T, 10)),
      majors: { create: [{ majorId: major.id }] },
    },
  });
  const school = await createSchool({ name: 'SMK Bermou' });
  await createMou(school.id, { tanggalMulai: addDays(T, -10), tanggalBerakhir: addDays(T, 300) });
  return { division, major, school, first: await quota('REQ-2099-0001'), second: await quota('REQ-2099-0002') };
}

function apply(ctx, quota, extra = {}) {
  const fields = { requestId: quota.id, schoolId: ctx.school.id, nama: 'Budi', majorId: ctx.major.id, nisnNim: '0012345678', email: 'budi@uji.test', phone: '081234567890', ...extra };
  let req = api().post('/api/v1/public/applications');
  for (const [key, value] of Object.entries(fields)) req = req.field(key, String(value));
  return req.attach('surat', png, 'surat.png');
}

// Siswa membuat kata sandi dari tautan di email akun lalu masuk.
async function activate(email) {
  const mail = await prisma.notificationOutbox.findFirst({ where: { recipient: email, subject: 'Buat kata sandi akun E-PKL Anda' } });
  const token = mail.body.match(/token=([\w-]+)/)[1];
  expect((await api().post('/api/v1/auth/reset-password').send({ token, password: SANDI })).status).toBe(200);
  const login = await api().post('/api/v1/auth/login').send({ email, password: SANDI });
  expect(login.status).toBe(200);
  return login.body.data.accessToken;
}

const mine = (token) => api().get('/api/v1/my/applications').set(auth(token));

describe('akun siswa dari pendaftaran', () => {
  it('pendaftaran pertama membuat akun siswa dan mengirim tautan Buat kata sandi, bukan kata sandi', async () => {
    const ctx = await setup();
    const res = await apply(ctx, ctx.first);
    expect(res.body.data.akun).toBe('baru');

    const user = await prisma.user.findUnique({ where: { email: 'budi@uji.test' } });
    expect(user).toMatchObject({ role: 'siswa', name: 'Budi', isActive: true, emailVerifiedAt: null });
    const mail = await prisma.notificationOutbox.findFirst({ where: { recipient: 'budi@uji.test', subject: 'Buat kata sandi akun E-PKL Anda' } });
    expect(mail.payload.sensitive).toBe(true);
    expect(mail.body).toContain('/atur-ulang-kata-sandi?token=');
    expect(mail.body).not.toContain(SANDI);
    // Status lewat tautan email tetap dikirim seperti sebelumnya.
    expect(await prisma.notificationOutbox.count({ where: { recipient: 'budi@uji.test', subject: { startsWith: 'Pengajuan PKL' } } })).toBe(1);

    const token = await activate('budi@uji.test');
    expect((await prisma.user.findUnique({ where: { id: user.id } })).emailVerifiedAt).not.toBeNull();
    const list = await mine(token);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({
      nama: 'Budi', jurusan: 'Teknik Mesin', sekolah: 'SMK Bermou', jalur: 'siswa', status: 'pengajuan_masuk',
      penempatan: { division: 'Produksi', workshop: null }, periodeMulai: addDays(T, 30), interview: null, peserta: null,
    });
  });

  it('email yang sama mendaftar lagi: pengajuan baru ditautkan ke akun yang sama tanpa email akun kedua', async () => {
    const ctx = await setup();
    await apply(ctx, ctx.first);
    const again = await apply(ctx, ctx.second, { email: 'BUDI@uji.test' });
    expect(again.status).toBe(201);
    expect(again.body.data.akun).toBe('ada');
    expect(await prisma.user.count({ where: { email: 'budi@uji.test' } })).toBe(1);
    expect(await prisma.notificationOutbox.count({ where: { subject: 'Buat kata sandi akun E-PKL Anda' } })).toBe(1);

    const list = await mine(await activate('budi@uji.test'));
    expect(list.body.data.map((e) => e.noRegistrasiPeserta)).toHaveLength(2);
  });

  it('pendaftaran lewat sekolah juga membuat akun untuk setiap siswa', async () => {
    const ctx = await setup();
    const sekolah = await loginAs('sekolah', { schoolId: ctx.school.id });
    const upload = await api().post('/api/v1/files').set(auth(sekolah.token)).field('category', 'surat_pengajuan').attach('file', png, 'surat.png');
    const students = ['budi', 'siti'].map((nama, i) => ({ nama, majorId: ctx.major.id, nisnNim: `001234567${i}`, email: `${nama}@uji.test`, phone: '081234567890' }));
    const res = await api().post('/api/v1/applications').set(auth(sekolah.token)).send({
      requestId: ctx.first.id, contactName: 'Bu Guru', contactEmail: 'guru@smk.test', contactPhone: '0811111111', suratFileId: upload.body.data.id, students,
    });
    expect(res.status).toBe(201);
    expect(await prisma.user.count({ where: { role: 'siswa' } })).toBe(2);
    expect(await prisma.applicationStudent.count({ where: { userId: null } })).toBe(0);
    expect(await prisma.user.count({ where: { email: 'guru@smk.test' } })).toBe(0);
  });

  it('email milik akun peran lain tidak ditautkan dan tidak dibuatkan akun', async () => {
    const ctx = await setup();
    const sekolah = await createUser('sekolah', { schoolId: ctx.school.id, email: 'tu@smk.test' });
    const res = await apply(ctx, ctx.first, { email: 'tu@smk.test' });
    expect(res.body.data.akun).toBeNull();
    expect(await prisma.applicationStudent.findFirst()).toMatchObject({ userId: null });
    expect((await prisma.user.findUnique({ where: { id: sekolah.id } })).role).toBe('sekolah');
    expect(await prisma.notificationOutbox.count({ where: { subject: 'Buat kata sandi akun E-PKL Anda' } })).toBe(0);
  });
});

describe('portal pengajuan saya', () => {
  it('profil pendaftar diambil dari pengajuan terbaru untuk mengisi formulir berikutnya', async () => {
    const ctx = await setup();
    await apply(ctx, ctx.first);
    await apply(ctx, ctx.second, { phone: '089999999999' });
    const token = await activate('budi@uji.test');
    const res = await api().get('/api/v1/my/profile').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      nama: 'Budi', email: 'budi@uji.test', phone: '089999999999', nisnNim: '0012345678', schoolId: ctx.school.id, majorId: ctx.major.id,
    });

    // Akun siswa tanpa pengajuan hanya mendapat nama dan email akun.
    const { token: kosong, user } = await loginAs('siswa');
    expect((await api().get('/api/v1/my/profile').set(auth(kosong))).body.data).toEqual({
      nama: user.name, email: user.email, phone: null, nisnNim: null, schoolId: null, majorId: null,
    });
    const { token: hrd } = await loginAs('hrd');
    expect((await api().get('/api/v1/my/profile').set(auth(hrd))).status).toBe(403);
  });

  it('siswa hanya melihat pengajuannya sendiri dan tidak bisa membuka halaman staf', async () => {
    const ctx = await setup();
    await apply(ctx, ctx.first);
    await apply(ctx, ctx.first, { nama: 'Siti', nisnNim: '0098765432', email: 'siti@uji.test' });
    const budi = await activate('budi@uji.test');
    const siti = await activate('siti@uji.test');
    expect((await mine(budi)).body.data.map((e) => e.nama)).toEqual(['Budi']);
    expect((await mine(siti)).body.data.map((e) => e.nama)).toEqual(['Siti']);
    expect(JSON.stringify((await mine(budi)).body)).not.toMatch(/0012345678|catatan/);

    for (const path of ['/api/v1/applications', '/api/v1/participants', '/api/v1/dashboard/summary', '/api/v1/users']) {
      expect((await api().get(path).set(auth(budi))).status, path).toBe(403);
    }
    const hrd = await loginAs('hrd');
    expect((await mine(hrd.token)).status).toBe(403);
  });

  it('jadwal interview dan data peserta tampil; tautan Zoom hanya selama jadwal berlaku', async () => {
    const ctx = await setup();
    await apply(ctx, ctx.first);
    const token = await activate('budi@uji.test');
    const entry = await prisma.applicationStudent.findFirst();
    const interview = await prisma.interview.create({
      data: { applicationStudentId: entry.id, scheduledAt: new Date(`${addDays(T, 3)}T02:00:00Z`), zoomUrl: 'https://zoom.us/j/123', catatan: 'rahasia' },
    });
    await prisma.applicationStudent.update({ where: { id: entry.id }, data: { status: 'interview' } });
    expect((await mine(token)).body.data[0].interview).toMatchObject({ status: 'dijadwalkan', zoomUrl: 'https://zoom.us/j/123' });

    await prisma.interview.update({ where: { id: interview.id }, data: { status: 'hadir' } });
    await prisma.applicationStudent.update({ where: { id: entry.id }, data: { status: 'diterima' } });
    await prisma.participant.create({
      data: {
        kodePeserta: 'PKL-2099-0001', applicationStudentId: entry.id, requestId: ctx.first.id, nama: 'Budi', schoolId: ctx.school.id, majorId: ctx.major.id,
        nisnNim: '0012345678', email: 'budi@uji.test', tanggalMasuk: d(addDays(T, 30)), tanggalSelesai: d(addDays(T, 200)), divisionId: ctx.division.id,
      },
    });
    const [row] = (await mine(token)).body.data;
    expect(row.interview).toMatchObject({ status: 'hadir', zoomUrl: null });
    expect(row.peserta).toEqual({
      kodePeserta: 'PKL-2099-0001', status: 'menunggu_data', tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 200), penempatan: { division: 'Produksi', workshop: null },
    });
    expect(JSON.stringify(row)).not.toContain('rahasia');
  });

  it('meminta tautan form data diri hanya untuk peserta Menunggu Data milik sendiri', async () => {
    const ctx = await setup();
    await apply(ctx, ctx.first);
    await apply(ctx, ctx.first, { nama: 'Siti', nisnNim: '0098765432', email: 'siti@uji.test' });
    const budi = await activate('budi@uji.test');
    const siti = await activate('siti@uji.test');
    const entry = await prisma.applicationStudent.findFirst({ where: { email: 'budi@uji.test' } });
    const link = (token) => api().post(`/api/v1/my/applications/${entry.id}/data-link`).set(auth(token));

    expect((await link(budi)).status).toBe(409);
    const participant = await prisma.participant.create({
      data: {
        kodePeserta: 'PKL-2099-0001', applicationStudentId: entry.id, requestId: ctx.first.id, nama: 'Budi', schoolId: ctx.school.id, majorId: ctx.major.id,
        nisnNim: '0012345678', email: 'budi@uji.test', tanggalMasuk: d(addDays(T, 30)), tanggalSelesai: d(addDays(T, 200)), divisionId: ctx.division.id,
      },
    });
    expect((await link(siti)).status).toBe(404);
    const ok = await link(budi);
    expect(ok.status).toBe(200);
    expect(ok.body.data).toEqual({ email: 'budi@uji.test' });
    const mail = await prisma.notificationOutbox.findFirst({ where: { recipient: 'budi@uji.test', subject: { startsWith: 'Lengkapi data diri' } } });
    expect(mail.body).toMatch(/\/data-diri\/[\w-]+/);

    await prisma.participant.update({ where: { id: participant.id }, data: { status: 'data_lengkap' } });
    expect((await link(budi)).status).toBe(409);
  });
});

describe('akun siswa di kelola pengguna', () => {
  it('admin bisa memfilter akun siswa, tetapi tidak membuat atau mengubah perannya', async () => {
    const ctx = await setup();
    await apply(ctx, ctx.first);
    const admin = await loginAs('admin');
    const list = await api().get('/api/v1/users?role=siswa').set(auth(admin.token));
    expect(list.body.data.map((u) => u.email)).toEqual(['budi@uji.test']);
    expect((await api().post('/api/v1/users').set(auth(admin.token)).send({ name: 'X', email: 'x@uji.test', role: 'siswa' })).status).toBe(400);
    const siswa = await prisma.user.findUnique({ where: { email: 'budi@uji.test' } });
    expect((await api().patch(`/api/v1/users/${siswa.id}`).set(auth(admin.token)).send({ role: 'hrd' })).status).toBe(400);
    expect((await api().patch(`/api/v1/users/${siswa.id}`).set(auth(admin.token)).send({ name: 'Budi Santoso' })).status).toBe(200);
  });
});
