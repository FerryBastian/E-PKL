import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createMou, createSchool, createUser, loginAs, resetDb } from './helpers.js';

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
  // Pemohon: perwakilan instansi yang sudah menautkan akunnya ke sekolah lewat form identitas, tanpa persetujuan HRD.
  const pemohon = await loginAs('pemohon', { schoolId: school.id });
  return { division, mesin, akuntansi, quota, school, noMou, pemohon };
}

async function uploadSurat(token) {
  const res = await api().post('/api/v1/files').set(auth(token)).field('category', 'surat_pengajuan').attach('file', png, 'surat.png');
  return res.body.data.id;
}

const student = (ctx, extra = {}) => ({ nama: 'Budi', majorId: ctx.mesin.id, nisnNim: '0012345678', email: 'budi@uji.test', phone: '081234567890', ...extra });
const schoolBody = (ctx, suratFileId, students) => ({
  requestId: ctx.quota.id, contactName: 'Bu Guru', contactEmail: 'guru@smk.test', contactPhone: '0811111111', suratFileId, students,
});

describe('pendaftaran jalur sekolah oleh pemohon', () => {
  it('banyak siswa, nomor registrasi, tanpa bukti ke pemohon, tautan status ke setiap siswa', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.pemohon.token);
    const res = await api().post('/api/v1/applications').set(auth(ctx.pemohon.token))
      .send(schoolBody(ctx, fileId, [student(ctx), student(ctx, { nama: 'Siti', nisnNim: '0098765432', email: 'siti@uji.test' })]));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ noRegistrasi: `REG-${YEAR}-0001`, source: 'sekolah', schoolId: ctx.school.id });
    expect(res.body.data.students.map((s) => [s.noRegistrasiPeserta, s.status])).toEqual([
      [`REG-${YEAR}-0001-01`, 'pengajuan_masuk'], [`REG-${YEAR}-0001-02`, 'pengajuan_masuk'],
    ]);

    // Instansi tidak lagi menerima bukti pengajuan (sejak 2026-11-18); nomor registrasinya ada di respons dan di akunnya.
    expect(await prisma.notificationOutbox.count({ where: { recipient: 'guru@smk.test' } })).toBe(0);
    const links = await prisma.notificationOutbox.findMany({ where: { recipient: { in: ['budi@uji.test', 'siti@uji.test'] }, relatedType: 'application_student' } });
    expect(links).toHaveLength(2);
    expect(links.every((l) => l.payload.sensitive && /\/status\/[\w-]+/.test(l.body))).toBe(true);
    expect(await prisma.secureToken.count({ where: { purpose: 'status_pengajuan' } })).toBe(2);
    expect(await prisma.auditLog.count({ where: { entity: 'applications', action: 'create' } })).toBe(1);
  });

  it('pilihan yang belum diisi diberi pesan yang menyebut apa yang perlu dipilih', async () => {
    const ctx = await setup();
    const res = await api().post('/api/v1/applications').set(auth(ctx.pemohon.token)).send({
      ...schoolBody(ctx, null, [student(ctx, { majorId: null })]), requestId: null,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(expect.arrayContaining([
      { field: 'requestId', message: 'Pilih program PKL.' },
      { field: 'suratFileId', message: 'Unggah surat pengajuan resmi dari sekolah.' },
      { field: 'students.0.majorId', message: 'Pilih jurusan.' },
    ]));
  });

  it('instansi tanpa MOU aktif tetap bisa mendaftar dan ditandai; akun tanpa instansi ditolak', async () => {
    const ctx = await setup();
    const noMou = await loginAs('pemohon', { schoolId: ctx.noMou.id });
    const fileId = await uploadSurat(noMou.token);
    const res = await api().post('/api/v1/applications').set(auth(noMou.token)).send(schoolBody(ctx, fileId, [student(ctx)]));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ schoolId: ctx.noMou.id, mouAktif: false });

    const tanpaInstansi = await loginAs('pemohon');
    const surat = await uploadSurat(tanpaInstansi.token);
    const rejected = await api().post('/api/v1/applications').set(auth(tanpaInstansi.token)).send(schoolBody(ctx, surat, [student(ctx, { nisnNim: '0099999999', email: 'lain@uji.test' })]));
    expect(rejected.status).toBe(409);
    expect(rejected.body.error.code).toBe('INSTITUTION_REQUIRED');
  });

  it('ditolak jika kuota belum dibuka, batas lewat, atau sudah terpenuhi', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.pemohon.token);
    const send = () => api().post('/api/v1/applications').set(auth(ctx.pemohon.token)).send(schoolBody(ctx, fileId, [student(ctx)]));
    await prisma.placementRequest.update({ where: { id: ctx.quota.id }, data: { status: 'disetujui' } });
    expect((await send()).body.error.code).toBe('QUOTA_CLOSED');
    await prisma.placementRequest.update({ where: { id: ctx.quota.id }, data: { status: 'dibuka', batasPendaftaran: d(addDays(T, -1)) } });
    expect((await send()).body.error.code).toBe('QUOTA_CLOSED');
    await prisma.placementRequest.update({ where: { id: ctx.quota.id }, data: { status: 'terpenuhi', batasPendaftaran: d(addDays(T, 5)) } });
    expect((await send()).body.error.code).toBe('QUOTA_FULL');
    await prisma.placementRequest.update({ where: { id: ctx.quota.id }, data: { status: 'dibuka', batasPendaftaran: d(T) } });
    expect((await send()).status).toBe(201);
  });

  it('ditolak jika jurusan nonaktif, NISN ganda, atau sudah punya pengajuan aktif', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.pemohon.token);
    const lama = await prisma.major.create({ data: { name: 'Jurusan Lama', isActive: false } });
    const wrongMajor = await api().post('/api/v1/applications').set(auth(ctx.pemohon.token))
      .send(schoolBody(ctx, fileId, [student(ctx, { majorId: lama.id }), student(ctx, { email: 'lain@uji.test' })]));
    expect(wrongMajor.status).toBe(400);
    expect(wrongMajor.body.error.details).toEqual([
      { field: 'students.0.majorId', message: 'Pilih jurusan dari daftar.' },
      { field: 'students.1.nisnNim', message: 'NISN/NIM sama dengan siswa baris 1.' },
    ]);

    expect((await api().post('/api/v1/applications').set(auth(ctx.pemohon.token)).send(schoolBody(ctx, fileId, [student(ctx)]))).status).toBe(201);
    const again = await api().post('/api/v1/applications').set(auth(ctx.pemohon.token)).send(schoolBody(ctx, fileId, [student(ctx)]));
    expect(again.status).toBe(400);
    expect(again.body.error.details[0]).toEqual({ field: 'students.0.nisnNim', message: `Siswa ini sudah punya pengajuan aktif pada program PKL yang sama (REG-${YEAR}-0001-01).` });

    await prisma.applicationStudent.updateMany({ data: { status: 'ditolak' } });
    expect((await api().post('/api/v1/applications').set(auth(ctx.pemohon.token)).send(schoolBody(ctx, fileId, [student(ctx)]))).status).toBe(201);
  });

  // Semua jurusan boleh mendaftar ke semua program (permintaan klien 2026-11-20); jurusan kuota hanya ditonjolkan.
  it('jurusan di luar jurusan utama tetap diterima dan ditandai untuk HRD', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.pemohon.token);
    const res = await api().post('/api/v1/applications').set(auth(ctx.pemohon.token))
      .send(schoolBody(ctx, fileId, [student(ctx), student(ctx, { nama: 'Sari', majorId: ctx.akuntansi.id, nisnNim: '0098765432', email: 'sari@uji.test' })]));
    expect(res.status).toBe(201);
    const hrd = await loginAs('hrd');
    const list = await api().get('/api/v1/application-students?sort=nama').set(auth(hrd.token));
    expect(list.body.data.map((a) => [a.nama, a.major.name, a.jurusanUtama])).toEqual([['Budi', 'Teknik Mesin', true], ['Sari', 'Akuntansi', false]]);
    expect(list.body.data[0].application.request.majors).toBeUndefined();
    const detail = await api().get(`/api/v1/application-students/${list.body.data[1].id}`).set(auth(hrd.token));
    expect(detail.body.data.jurusanUtama).toBe(false);
  });

  it('surat harus diunggah akun pemohon yang sama', async () => {
    const ctx = await setup();
    const hrd = await loginAs('hrd');
    const othersFile = await uploadSurat(hrd.token);
    const res = await api().post('/api/v1/applications').set(auth(ctx.pemohon.token)).send(schoolBody(ctx, othersFile, [student(ctx)]));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('suratFileId');
  });

  it('akun instansi yang sama berbagi pengajuan; instansi lain tidak melihat; HRD melihat semua; divisi tidak punya akses', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.pemohon.token);
    const { body } = await api().post('/api/v1/applications').set(auth(ctx.pemohon.token)).send(schoolBody(ctx, fileId, [student(ctx)]));
    const colleague = await loginAs('pemohon', { schoolId: ctx.school.id });
    expect((await api().get('/api/v1/applications').set(auth(colleague.token))).body.meta.total).toBe(1);
    expect((await api().get(`/api/v1/applications/${body.data.id}`).set(auth(colleague.token))).status).toBe(200);
    // Surat pengajuan bisa dibuka rekan satu instansi, bukan hanya pengunggahnya.
    expect((await api().get(`/api/v1/files/${fileId}`).set(auth(colleague.token))).status).toBe(200);
    const other = await loginAs('pemohon', { schoolId: ctx.noMou.id });
    expect((await api().get('/api/v1/applications').set(auth(other.token))).body.meta.total).toBe(0);
    expect((await api().get(`/api/v1/applications/${body.data.id}`).set(auth(other.token))).status).toBe(404);
    expect((await api().get(`/api/v1/files/${fileId}`).set(auth(other.token))).status).toBe(403);
    expect((await api().get(`/api/v1/applications/${body.data.id}`).set(auth(ctx.pemohon.token))).status).toBe(200);
    const hrd = await loginAs('hrd');
    expect((await api().get('/api/v1/applications').set(auth(hrd.token))).body.meta.total).toBe(1);
    const divisi = await loginAs('divisi');
    expect((await api().get('/api/v1/applications').set(auth(divisi.token))).status).toBe(403);
  });
});

describe('siswa hanya lewat halaman publik', () => {
  it('setiap siswa menerima tautan status; halaman status tanpa data pribadi; tidak ada akun siswa', async () => {
    const ctx = await setup();
    const fileId = await uploadSurat(ctx.pemohon.token);
    expect((await api().post('/api/v1/applications').set(auth(ctx.pemohon.token)).send(schoolBody(ctx, fileId, [student(ctx)]))).status).toBe(201);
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
    expect(await prisma.user.count({ where: { email: 'budi@uji.test' } })).toBe(0);
  });

  it('jalur mandiri dan daftar sekolah publik sudah tidak ada', async () => {
    await setup();
    expect((await api().post('/api/v1/public/applications').send({})).status).toBe(404);
    expect((await api().get('/api/v1/public/schools')).status).toBe(404);
    expect((await api().get('/api/v1/public/upload-rules')).body.data).toEqual({ maxSizeMb: 5, maxImageSizeMb: 1, allowedMimes: ['application/pdf', 'image/jpeg', 'image/png'] });
  });
});
