import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { resolveStoredPath } from '../src/modules/files/files.service.js';
import { missingForComplete } from '../src/modules/participants/participants.service.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, companyId, createSchool, loginAs, resetDb } from './helpers.js';

// Jalur mahasiswa melamar sendiri (keputusan klien 2026-11-11).
const T = today();
beforeEach(resetDb);

const kampus = { name: 'Universitas Uji Coba', type: 'universitas', address: 'Jl. Kampus 1', city: 'Kota Salatiga', province: 'Jawa Tengah' };

async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const other = await prisma.major.create({ data: { name: 'Akuntansi' } });
  const divisi = await loginAs('divisi', { divisionId: division.id });
  const hrd = await loginAs('hrd');
  const quota = async (sasaran, majors = [major.id]) => {
    const { body } = await api().post('/api/v1/requests').set(auth(divisi.token)).send({
      jumlah: 2, jenis: 'tambahan', sasaran, periodeMulai: addDays(T, 30), periodeSelesai: addDays(T, 180), alasan: 'Butuh peserta.', tugas: 'Membantu operator.', kompetensi: 'Membaca gambar kerja.', majorIds: majors,
    });
    await api().post(`/api/v1/requests/${body.data.id}/submit`).set(auth(divisi.token));
    await api().post(`/api/v1/requests/${body.data.id}/review`).set(auth(hrd.token)).send({ keputusan: 'disetujui' });
    await api().post(`/api/v1/requests/${body.data.id}/publish`).set(auth(hrd.token)).send({ batasPendaftaran: addDays(T, 10) });
    return body.data.id;
  };
  return { division, major, other, divisi, hrd, quota };
}

async function upload(user, category) {
  const storedPath = `2026/11/${category}-${user.id}.pdf`;
  await mkdir(dirname(resolveStoredPath(storedPath)), { recursive: true });
  await writeFile(resolveStoredPath(storedPath), '%PDF-1.4 uji');
  return prisma.file.create({
    data: { originalName: `${category}.pdf`, storedPath, mime: 'application/pdf', size: 12, sha256: 'x'.repeat(64), category, uploadedBy: user.id },
  });
}

async function student(ctx, { withFiles = true } = {}) {
  const account = await loginAs('pemohon');
  expect((await api().post('/api/v1/my/mahasiswa/akun').set(auth(account.token)).send({ jenis: 'mahasiswa' })).status).toBe(200);
  const cv = withFiles ? await upload(account.user, 'cv') : null;
  const ktm = withFiles ? await upload(account.user, 'ktm') : null;
  const profile = await api().put('/api/v1/my/mahasiswa/profil').set(auth(account.token)).send({
    nama: 'Rina Mahasiswa', nim: '2201001', kampus, majorId: ctx.major.id, jenjang: 's1', semester: 6, ipk: '3.45', phone: '081234567890', teleponInstansi: '0298-321456',
    cvFileId: cv?.id ?? null, ktmFileId: ktm?.id ?? null, portofolioUrl: 'https://github.com/rina', mahasiswaAktif: true,
  });
  expect(profile.status).toBe(200);
  return { ...account, profile: profile.body.data, cv, ktm };
}

const applyBody = (requestId, surat, extra = {}) => ({
  requestId, suratPengantarFileId: surat.id, jenisMagang: 'wajib_kurikulum', periodeMulai: addDays(T, 30), periodeSelesai: addDays(T, 120),
  motivasi: 'Ingin belajar proses produksi.', ...extra,
});

describe('akun mahasiswa', () => {
  it('akun Google baru memilih menjadi mahasiswa; akun yang sudah menautkan instansi atau akun staf tidak bisa', async () => {
    const ctx = await setup();
    const fresh = await loginAs('pemohon');
    const res = await api().post('/api/v1/my/mahasiswa/akun').set(auth(fresh.token)).send({ jenis: 'mahasiswa' });
    expect(res.body.data).toEqual({ role: 'mahasiswa', kategori: 'mahasiswa' });
    expect((await prisma.user.findUnique({ where: { id: fresh.user.id } })).role).toBe('mahasiswa');
    expect(await prisma.auditLog.count({ where: { entity: 'users', entityId: fresh.user.id, action: 'update' } })).toBe(1);

    const school = await createSchool();
    const instansi = await loginAs('pemohon', { schoolId: school.id });
    expect((await api().post('/api/v1/my/mahasiswa/akun').set(auth(instansi.token)).send({ jenis: 'mahasiswa' })).status).toBe(409);
    expect((await api().post('/api/v1/my/mahasiswa/akun').set(auth(ctx.hrd.token)).send({ jenis: 'mahasiswa' })).status).toBe(403);
    // Akun instansi tidak bisa memakai endpoint mahasiswa, dan sebaliknya.
    expect((await api().get('/api/v1/my/mahasiswa/profil').set(auth(instansi.token))).status).toBe(403);
  });

  it('profil: kampus dibuat tanpa menjadikan mahasiswa kontaknya, lengkap setelah CV dan KTM, berkas orang lain ditolak', async () => {
    const ctx = await setup();
    const incomplete = await student(ctx, { withFiles: false });
    expect(incomplete.profile).toMatchObject({ nim: '2201001', nama: 'Rina Mahasiswa', jenjang: 's1', semester: 6, ipk: 3.45, lengkap: false, school: { name: 'Universitas Uji Coba' } });
    const school = await prisma.school.findFirst({ where: { name: 'Universitas Uji Coba' } });
    expect(school).toMatchObject({ type: 'universitas', contactEmail: null, contactName: null, selfRegistered: true });
    // Mengisi profil tidak memberi tahu HRD; kampus baru disampaikan saat lamaran pertamanya dijadwalkan interview.
    expect(await prisma.notificationOutbox.count({ where: { relatedType: 'school', relatedId: school.id } })).toBe(0);
    expect((await prisma.user.findUnique({ where: { id: incomplete.user.id } })).phone).toBe('081234567890');

    const someoneElse = await upload(ctx.hrd.user, 'cv');
    const bad = await api().put('/api/v1/my/mahasiswa/profil').set(auth(incomplete.token)).send({
      nama: 'Rina Mahasiswa', nim: '2201001', kampus, majorId: ctx.major.id, jenjang: 's1', semester: 6, phone: '081234567890', teleponInstansi: '0298-321456', cvFileId: someoneElse.id, mahasiswaAktif: true,
    });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details).toEqual([{ field: 'cvFileId', message: 'Unggah ulang CV.' }]);
    const notActive = await api().put('/api/v1/my/mahasiswa/profil').set(auth(incomplete.token)).send({
      nama: 'Rina Mahasiswa', nim: '2201001', kampus, majorId: ctx.major.id, jenjang: 's1', semester: 6, phone: '081234567890', teleponInstansi: '0298-321456', mahasiswaAktif: false,
    });
    expect(notActive.body.error.details.map((d) => d.field)).toContain('mahasiswaAktif');

    const complete = await student(ctx);
    expect(complete.profile).toMatchObject({ lengkap: true, cv: { id: complete.cv.id }, ktm: { id: complete.ktm.id } });
    // Kampus yang sama dipakai ulang, tidak dibuat dua kali.
    expect(await prisma.school.count({ where: { name: 'Universitas Uji Coba' } })).toBe(1);
    const me = await api().get('/api/v1/auth/me').set(auth(complete.token));
    expect(me.body.data).toMatchObject({ role: 'mahasiswa', studentProfile: true });
  });
});

describe('lamaran mahasiswa', () => {
  it('melamar kuota mahasiswa: tercatat sebagai pengajuan kampus, email bukti, terlihat HRD lengkap dengan CV', async () => {
    const ctx = await setup();
    const forStudents = await ctx.quota('mahasiswa');
    const forSchools = await ctx.quota('sekolah');
    const mhs = await student(ctx);
    const surat = await upload(mhs.user, 'surat_pengajuan');

    const wrongAudience = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(forSchools, surat));
    expect(wrongAudience.status).toBe(409);
    expect(wrongAudience.body.error.code).toBe('AUDIENCE_MISMATCH');

    const res = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(forStudents, surat));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'pengajuan_masuk', kampus: 'Universitas Uji Coba', jurusan: 'Teknik Mesin', jenisMagang: 'wajib_kurikulum',
      penempatan: { division: 'Produksi' }, periodeDiinginkan: { mulai: addDays(T, 30), selesai: addDays(T, 120) }, mouKampusAktif: false, sertifikatTersedia: false,
    });
    const application = await prisma.application.findFirst({ include: { students: { include: { studentDetail: true } } } });
    expect(application).toMatchObject({ source: 'siswa', submittedByUserId: mhs.user.id, contactEmail: mhs.user.email, suratPengajuanFileId: surat.id });
    expect(application.students[0]).toMatchObject({ nama: 'Rina Mahasiswa', nisnNim: '2201001', majorId: ctx.major.id });
    expect(application.students[0].studentDetail).toMatchObject({ cvFileId: mhs.cv.id, ktmFileId: mhs.ktm.id, semester: 6, motivasi: 'Ingin belajar proses produksi.' });
    const mails = await prisma.notificationOutbox.findMany({ where: { recipient: mhs.user.email, channel: 'email' } });
    expect(mails.map((m) => m.subject)).toEqual([`Lamaran magang DTECH ${application.noRegistrasi} terkirim`]);
    expect(mails[0].body).toContain('/lamaran-saya');

    // Lamaran yang sama dikirim lagi tertahan aturan satu lamaran diproses dalam satu waktu.
    const again = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(forStudents, surat));
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('APPLICATION_PENDING');

    const list = await api().get('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token));
    expect(list.body.data).toHaveLength(1);

    const detail = await api().get(`/api/v1/application-students/${application.students[0].id}`).set(auth(ctx.hrd.token));
    expect(detail.body.data.application.source).toBe('siswa');
    expect(detail.body.data.studentDetail).toMatchObject({ jenjang: 's1', ipk: 3.45, cv: { id: mhs.cv.id }, ktm: { id: mhs.ktm.id }, portofolioUrl: 'https://github.com/rina' });
    expect((await api().get(`/api/v1/files/${mhs.cv.id}`).set(auth(ctx.hrd.token))).status).toBe(200);
    // HRD perusahaan lain tidak bisa membuka CV lamaran untuk perusahaan ini.
    const hrdBmi = await loginAs('hrd', { companyId: await companyId('bmi') });
    expect((await api().get(`/api/v1/files/${mhs.cv.id}`).set(auth(hrdBmi.token))).status).toBe(404);

    // Selama diseleksi, akun kampus belum melihat lamaran mandiri mahasiswanya.
    const kampusAccount = await loginAs('pemohon', { schoolId: application.schoolId });
    expect((await api().get('/api/v1/applications').set(auth(kampusAccount.token))).body.data).toEqual([]);
    expect((await api().get(`/api/v1/applications/${application.id}`).set(auth(kampusAccount.token))).status).toBe(404);
    expect((await api().get(`/api/v1/files/${surat.id}`).set(auth(kampusAccount.token))).status).toBe(403);
  });

  it('satu lamaran diproses dalam satu waktu: lowongan lain terkunci sampai lamaran itu ditolak', async () => {
    const ctx = await setup();
    const mhs = await student(ctx);
    const first = await ctx.quota('mahasiswa');
    const second = await ctx.quota('mahasiswa');
    const surat = await upload(mhs.user, 'surat_pengajuan');
    const me = async () => (await api().get('/api/v1/auth/me').set(auth(mhs.token))).body.data;
    expect((await me()).lamaranAktif).toBeNull();

    const sent = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(first, surat));
    expect(sent.status).toBe(201);
    expect((await me()).lamaranAktif).toMatchObject({ requestId: first, noRegistrasi: sent.body.data.noRegistrasi, perusahaan: 'DTECH', penempatan: 'Produksi' });

    const blocked = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(second, surat));
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('APPLICATION_PENDING');
    expect(blocked.body.message).toBe(`Anda masih punya lamaran yang sedang diproses (${sent.body.data.noRegistrasi}, Produksi, DTECH). Program PKL lain bisa dilamar jika lamaran itu tidak diterima.`);

    // Interview masih dihitung diproses.
    await prisma.applicationStudent.updateMany({ data: { status: 'interview' } });
    expect((await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(second, surat))).status).toBe(409);

    const rejected = await api().post(`/api/v1/application-students/${sent.body.data.id}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'Kuota sudah penuh.' });
    expect(rejected.status).toBe(200);
    // Mahasiswa yang melamar sendiri: satu pesan saja, menyebut magang, berisi penolakan dan alasannya saja.
    const rejectMails = await prisma.notificationOutbox.findMany({ where: { subject: { startsWith: 'Hasil seleksi' }, channel: 'email' } });
    expect(rejectMails).toHaveLength(1);
    expect(rejectMails[0].subject).toBe(`Hasil seleksi magang DTECH: ${sent.body.data.noRegistrasiPeserta}`);
    expect(rejectMails[0].body).toContain('lamaran Anda dengan nomor registrasi');
    expect(rejectMails[0].body).toContain('Alasan: Kuota sudah penuh.');
    expect(rejectMails[0].body).not.toMatch(/lowongan lain|cari-lowongan/);
    expect((await me()).lamaranAktif).toBeNull();
    expect((await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(second, surat))).status).toBe(201);
  });

  it('dua lamaran yang dikirim bersamaan: hanya satu yang tercatat', async () => {
    const ctx = await setup();
    const mhs = await student(ctx);
    const quotas = [await ctx.quota('mahasiswa'), await ctx.quota('mahasiswa')];
    const surat = await upload(mhs.user, 'surat_pengajuan');
    const results = await Promise.all(quotas.map((q) => api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(q, surat))));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.application.count({ where: { submittedByUserId: mhs.user.id } })).toBe(1);
  });

  it('selama magang berjalan mahasiswa tidak bisa melamar lagi; setelah selesai bisa', async () => {
    const ctx = await setup();
    const mhs = await student(ctx);
    const first = await ctx.quota('mahasiswa');
    const second = await ctx.quota('mahasiswa');
    const surat = await upload(mhs.user, 'surat_pengajuan');
    await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(first, surat));
    const me = async () => (await api().get('/api/v1/auth/me').set(auth(mhs.token))).body.data;
    expect((await me()).pklBerjalan).toBe(false);

    const applicant = await prisma.applicationStudent.findFirst();
    await prisma.applicationStudent.update({ where: { id: applicant.id }, data: { status: 'interview' } });
    await api().post(`/api/v1/application-students/${applicant.id}/accept`).set(auth(ctx.hrd.token))
      .send({ divisionId: ctx.division.id, tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 120) });
    expect((await me()).pklBerjalan).toBe(true);
    const blocked = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(second, surat));
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('INTERNSHIP_RUNNING');
    expect(blocked.body.message).toBe('Anda sedang magang di DTECH. Program PKL lain bisa dilamar setelah magang Anda selesai.');

    await prisma.participant.updateMany({ data: { status: 'selesai' } });
    expect((await me()).pklBerjalan).toBe(false);
    expect((await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(second, surat))).status).toBe(201);
  });

  // Permintaan pengguna 2026-11-13: siswa yang dikembalikan tidak bisa mendaftar lagi, instansinya tetap boleh.
  it('setelah dikembalikan karena pelanggaran, mahasiswa itu tidak bisa melamar atau didaftarkan kampusnya lagi', async () => {
    const ctx = await setup();
    const mhs = await student(ctx);
    const first = await ctx.quota('mahasiswa');
    const second = await ctx.quota('mahasiswa');
    const surat = await upload(mhs.user, 'surat_pengajuan');
    await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(first, surat));
    const applicant = await prisma.applicationStudent.findFirst();
    await prisma.applicationStudent.update({ where: { id: applicant.id }, data: { status: 'interview' } });
    await api().post(`/api/v1/application-students/${applicant.id}/accept`).set(auth(ctx.hrd.token))
      .send({ divisionId: ctx.division.id, tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 120) });
    const participant = await prisma.participant.findFirst();
    const ended = await api().post(`/api/v1/participants/${participant.id}/end`).set(auth(ctx.hrd.token))
      .send({ status: 'dikembalikan', jenis: 'pelanggaran', kategori: 'kedisiplinan', alasan: 'Hasil nurturing.' });
    expect(ended.status).toBe(200);

    const me = (await api().get('/api/v1/auth/me').set(auth(mhs.token))).body.data;
    expect(me).toMatchObject({ pklBerjalan: false, pklDikembalikan: true });
    const blocked = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(second, surat));
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('PARTICIPATION_RETURNED');
    expect(blocked.body.message).toContain('Magang Anda di DTECH diakhiri dengan status Dikembalikan');

    // Kampusnya tetap bisa mendaftarkan mahasiswa lain, tetapi tidak mahasiswa ini (NIM sama, atau email sama).
    const kampusId = mhs.profile.schoolId;
    const instansi = await loginAs('pemohon', { schoolId: kampusId });
    const suratKampus = await upload(instansi.user, 'surat_pengajuan');
    const submit = (students) => api().post('/api/v1/applications').set(auth(instansi.token)).send({
      requestId: second, contactName: 'Bu Dosen', contactEmail: 'dosen@uji.test', contactPhone: '081200000000', suratFileId: suratKampus.id, students,
    });
    const row = (data) => ({ nama: 'Rina Mahasiswa', majorId: ctx.major.id, phone: '081200000001', ...data });
    const byNim = await submit([row({ nisnNim: '2201001', email: 'rina.lain@uji.test' })]);
    expect(byNim.status).toBe(400);
    expect(byNim.body.error.details).toEqual([{ field: 'students.0.nisnNim', message: `Siswa ini pernah dikembalikan dari PKL (${participant.kodePeserta}) dan tidak bisa didaftarkan lagi.` }]);
    const byEmail = await submit([row({ nisnNim: '9999999', email: mhs.user.email.toUpperCase() })]);
    expect(byEmail.status).toBe(400);
    expect((await submit([row({ nama: 'Budi Mahasiswa', nisnNim: '2201002', email: 'budi@uji.test' })])).status).toBe(201);

    // Instansi lain tidak bisa menebak status ini lewat email: pengajuannya tidak ditolak, HRD yang menahannya saat menerima.
    const lain = await loginAs('pemohon', { schoolId: (await createSchool({ name: 'Universitas Lain', type: 'universitas' })).id });
    const suratLain = await upload(lain.user, 'surat_pengajuan');
    const other = await api().post('/api/v1/applications').set(auth(lain.token)).send({
      requestId: second, contactName: 'Pak Dosen', contactEmail: 'dosen@lain.test', contactPhone: '081200000002', suratFileId: suratLain.id,
      students: [row({ nisnNim: '2201001', email: mhs.user.email })],
    });
    expect(other.status).toBe(201);
    expect(JSON.stringify(other.body)).not.toContain(participant.kodePeserta);
  });

  it('pengajuan yang masuk sebelum siswanya dikembalikan tidak bisa diterima HRD sesudahnya', async () => {
    const ctx = await setup();
    const quota = await ctx.quota('sekolah');
    const other = await ctx.quota('sekolah');
    const school = await createSchool();
    const instansi = await loginAs('pemohon', { schoolId: school.id });
    const surat = await upload(instansi.user, 'surat_pengajuan');
    const submit = (requestId) => api().post('/api/v1/applications').set(auth(instansi.token)).send({
      requestId, contactName: 'Bu Guru', contactEmail: 'guru@uji.test', contactPhone: '081200000000', suratFileId: surat.id,
      students: [{ nama: 'Siswa SMK', majorId: ctx.major.id, nisnNim: '0012345678', email: 'siswa@uji.test', phone: '081200000001' }],
    });
    expect((await submit(quota)).status).toBe(201);
    expect((await submit(other)).status).toBe(201);
    const [first, pending] = await prisma.applicationStudent.findMany({ orderBy: { id: 'asc' } });
    await prisma.applicationStudent.updateMany({ data: { status: 'interview' } });
    const accept = (id) => api().post(`/api/v1/application-students/${id}/accept`).set(auth(ctx.hrd.token))
      .send({ divisionId: ctx.division.id, tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 120) });
    expect((await accept(first.id)).status).toBe(200);
    const participant = await prisma.participant.findFirst();
    await api().post(`/api/v1/participants/${participant.id}/end`).set(auth(ctx.hrd.token))
      .send({ status: 'dikembalikan', jenis: 'dikeluarkan', kategori: 'absensi', alasan: 'Tidak hadir berturut-turut.' });

    const res = await accept(pending.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PARTICIPATION_RETURNED');
    expect(await prisma.participant.count()).toBe(1);
  });

  it('dikembalikan karena ditarik instansi tidak mengunci lamaran berikutnya', async () => {
    const ctx = await setup();
    const mhs = await student(ctx);
    const first = await ctx.quota('mahasiswa');
    const second = await ctx.quota('mahasiswa');
    const surat = await upload(mhs.user, 'surat_pengajuan');
    await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(first, surat));
    const applicant = await prisma.applicationStudent.findFirst();
    await prisma.applicationStudent.update({ where: { id: applicant.id }, data: { status: 'interview' } });
    await api().post(`/api/v1/application-students/${applicant.id}/accept`).set(auth(ctx.hrd.token))
      .send({ divisionId: ctx.division.id, tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 120) });
    const participant = await prisma.participant.findFirst();
    await api().post(`/api/v1/participants/${participant.id}/end`).set(auth(ctx.hrd.token))
      .send({ status: 'dikembalikan', jenis: 'ditarik_instansi', alasan: 'Ditarik kampus untuk ujian.' });

    expect((await api().get('/api/v1/auth/me').set(auth(mhs.token))).body.data.pklDikembalikan).toBe(false);
    expect((await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(second, surat))).status).toBe(201);
  });

  it('lamaran mandiri yang diterima tampil di akun kampusnya beserta surat pengantar, tanpa CV; kampus lain tidak', async () => {
    const ctx = await setup();
    const mhs = await student(ctx);
    const surat = await upload(mhs.user, 'surat_pengajuan');
    await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(await ctx.quota('mahasiswa'), surat));
    const applicant = await prisma.applicationStudent.findFirst({ include: { application: true } });
    await prisma.applicationStudent.update({ where: { id: applicant.id }, data: { status: 'interview' } });
    const accept = await api().post(`/api/v1/application-students/${applicant.id}/accept`).set(auth(ctx.hrd.token))
      .send({ divisionId: ctx.division.id, tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 120) });
    expect(accept.status).toBe(200);

    const kampusAccount = await loginAs('pemohon', { schoolId: applicant.application.schoolId });
    const list = await api().get('/api/v1/applications?search=Rina').set(auth(kampusAccount.token));
    expect(list.body.data.map((a) => a.id)).toEqual([applicant.applicationId]);
    const detail = await api().get(`/api/v1/applications/${applicant.applicationId}`).set(auth(kampusAccount.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({ source: 'siswa', students: [{ nama: 'Rina Mahasiswa', status: 'diterima' }] });
    expect(detail.body.data.students[0].studentDetail).toBeUndefined();
    expect((await api().get(`/api/v1/files/${surat.id}`).set(auth(kampusAccount.token))).status).toBe(200);
    expect((await api().get(`/api/v1/files/${mhs.cv.id}`).set(auth(kampusAccount.token))).status).toBe(403);

    const otherSchool = await loginAs('pemohon', { schoolId: (await createSchool()).id });
    expect((await api().get('/api/v1/applications').set(auth(otherSchool.token))).body.data).toEqual([]);
    expect((await api().get(`/api/v1/applications/${applicant.applicationId}`).set(auth(otherSchool.token))).status).toBe(404);
    expect((await api().get(`/api/v1/files/${surat.id}`).set(auth(otherSchool.token))).status).toBe(403);
  });

  it('diterima tanpa MOU kampus: email penerimaan memberi tahu mahasiswa bahwa MOU tetap wajib', async () => {
    const ctx = await setup();
    const mhs = await student(ctx);
    const surat = await upload(mhs.user, 'surat_pengajuan');
    await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(await ctx.quota('mahasiswa'), surat));
    const applicant = await prisma.applicationStudent.findFirst();
    await prisma.applicationStudent.update({ where: { id: applicant.id }, data: { status: 'interview' } });
    const res = await api().post(`/api/v1/application-students/${applicant.id}/accept`).set(auth(ctx.hrd.token))
      .send({ divisionId: ctx.division.id, tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 120) });
    expect(res.status).toBe(200);
    const mails = await prisma.notificationOutbox.findMany({ where: { recipient: mhs.user.email, channel: 'email', relatedType: 'letter' } });
    expect(mails).toHaveLength(1);
    expect(mails[0].body).toContain('Universitas Uji Coba belum memiliki MOU aktif dengan perusahaan. Anda tetap diterima, tetapi MOU wajib dilengkapi');
  });

  it('mengganti nama di profil ikut mengganti nama lamaran yang masih diseleksi, bukan yang sudah selesai', async () => {
    const ctx = await setup();
    const mhs = await student(ctx);
    const surat = await upload(mhs.user, 'surat_pengajuan');
    await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(await ctx.quota('mahasiswa'), surat));
    const rename = (nama) => api().put('/api/v1/my/mahasiswa/profil').set(auth(mhs.token)).send({
      nama, nim: '2201001', kampus, majorId: ctx.major.id, jenjang: 's1', semester: 6, ipk: '3.45', phone: '081234567890', teleponInstansi: '0298-321456',
      cvFileId: mhs.cv.id, ktmFileId: mhs.ktm.id, mahasiswaAktif: true,
    });
    expect((await rename('Rina Kartika Sari')).status).toBe(200);
    const row = () => prisma.application.findFirst({ include: { students: true } });
    expect((await row()).contactName).toBe('Rina Kartika Sari');
    expect((await row()).students[0].nama).toBe('Rina Kartika Sari');

    await prisma.applicationStudent.updateMany({ data: { status: 'ditolak' } });
    expect((await rename('Rina K. Sari')).status).toBe(200);
    expect((await row()).students[0].nama).toBe('Rina Kartika Sari');
    expect((await prisma.user.findUnique({ where: { id: mhs.user.id } })).name).toBe('Rina K. Sari');
  });

  it('syarat melamar: profil lengkap, surat pengantar milik sendiri, periode masuk akal, jurusan termasuk kuota', async () => {
    const ctx = await setup();
    const quota = await ctx.quota('semua');
    const otherMajor = await ctx.quota('mahasiswa', [ctx.other.id]);
    const noFiles = await student(ctx, { withFiles: false });
    const suratNoFiles = await upload(noFiles.user, 'surat_pengajuan');
    const incomplete = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(noFiles.token)).send(applyBody(quota, suratNoFiles));
    expect(incomplete.status).toBe(409);
    expect(incomplete.body.error.code).toBe('PROFILE_INCOMPLETE');

    const mhs = await student(ctx);
    const foreign = await upload(ctx.hrd.user, 'surat_pengajuan');
    const surat = await upload(mhs.user, 'surat_pengajuan');
    const badFile = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(quota, foreign));
    expect(badFile.body.error.details).toEqual([{ field: 'suratPengantarFileId', message: 'Unggah surat pengantar dari kampus.' }]);
    const backwards = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(quota, surat, { periodeSelesai: addDays(T, 20) }));
    expect(backwards.body.error.details[0].field).toBe('periodeSelesai');
    const major = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(otherMajor, surat));
    expect(major.status).toBe(400);
    expect(major.body.error.details[0].field).toBe('majorId');
    expect((await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(quota, surat))).status).toBe(201);
  });

  it('sasaran kuota juga berlaku untuk instansi: SMK tidak bisa mendaftar ke kuota khusus mahasiswa', async () => {
    const ctx = await setup();
    const quota = await ctx.quota('mahasiswa');
    const school = await createSchool();
    const instansi = await loginAs('pemohon', { schoolId: school.id });
    const surat = await upload(instansi.user, 'surat_pengajuan');
    const res = await api().post('/api/v1/applications').set(auth(instansi.token)).send({
      requestId: quota, contactName: 'Bu Guru', contactEmail: 'guru@uji.test', contactPhone: '081200000000', suratFileId: surat.id,
      students: [{ nama: 'Siswa SMK', majorId: ctx.major.id, nisnNim: '0012345678', email: 'siswa@uji.test', phone: '081200000001' }],
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('AUDIENCE_MISMATCH');
    const portal = await api().get('/api/v1/public/quotas?sasaran=sekolah');
    expect(portal.body.data).toEqual([]);
    const forStudents = await api().get('/api/v1/public/quotas?sasaran=mahasiswa');
    expect(forStudents.body.data.map((q) => q.sasaran)).toEqual(['mahasiswa']);
  });
});

describe('data diri peserta dari kampus', () => {
  it('surat pernyataan tidak wajib untuk peserta universitas atau politeknik, tetap wajib untuk SMK', async () => {
    const base = {
      tempatLahir: 'Salatiga', tanggalLahir: '2004-01-01', alamat: 'Jl. Uji', phone: '0812', bankName: 'BRI', noRekening: 'x', namaPemilikRekening: 'R', hubunganPemilik: 'sendiri',
      isMinor: false, documents: [{ type: 'kartu_pelajar', status: 'terverifikasi' }, { type: 'kk', status: 'terverifikasi' }],
      // Aturan dokumen berlaku per perusahaan (2026-11-16), jadi peserta selalu membawa perusahaannya.
      companyId: await companyId('dtech'),
    };
    expect(await missingForComplete({ ...base, school: { type: 'universitas' } })).toEqual([]);
    expect(await missingForComplete({ ...base, school: { type: 'politeknik' } })).toEqual([]);
    expect(await missingForComplete({ ...base, school: { type: 'smk' } })).toEqual(['Surat pernyataan bermaterai terverifikasi']);
  });
});

// Siswa SMK/SMA boleh mendaftar sendiri dengan isian ringkas (permintaan pengguna 2026-11-17); sekolah dikabari saat diterima.
describe('siswa SMK/SMA mendaftar sendiri', () => {
  const sekolah = { name: 'SMK Mandiri Uji', type: 'smk', address: 'Jl. Sekolah 2', city: 'Kota Salatiga', province: 'Jawa Tengah' };
  async function siswa(ctx, extra = {}) {
    const account = await loginAs('pemohon');
    const chosen = await api().post('/api/v1/my/mahasiswa/akun').set(auth(account.token)).send({ jenis: 'siswa' });
    expect(chosen.body.data).toEqual({ role: 'mahasiswa', kategori: 'siswa' });
    const profile = await api().put('/api/v1/my/mahasiswa/profil').set(auth(account.token)).send({
      kategori: 'siswa', nama: 'Budi Siswa', nim: '0012345678', kampus: sekolah, majorId: ctx.major.id, kelas: 11, phone: '081234567891',
      teleponInstansi: '0812-7777-8888', guruPembimbing: 'Pak Harto', siswaAktif: true, ...extra,
    });
    return { ...account, profile };
  }

  it('profil ringkas tanpa CV dan KTM; NISN, kelas, guru pembimbing, dan telepon sekolah wajib', async () => {
    const ctx = await setup();
    const budi = await siswa(ctx);
    expect(budi.profile.status).toBe(200);
    expect(budi.profile.body.data).toMatchObject({
      kategori: 'siswa', nim: '0012345678', kelas: 11, guruPembimbing: 'Pak Harto', teleponInstansi: '0812-7777-8888',
      jenjang: null, semester: null, cvFileId: null, lengkap: true, school: { name: 'SMK Mandiri Uji', type: 'smk' },
    });
    expect((await api().get('/api/v1/auth/me').set(auth(budi.token))).body.data).toMatchObject({ studentProfile: true, kategoriPelamar: 'siswa' });

    const bad = await api().put('/api/v1/my/mahasiswa/profil').set(auth(budi.token)).send({
      kategori: 'siswa', nama: 'Budi Siswa', nim: '12345', kampus: { ...sekolah, type: 'universitas' }, majorId: ctx.major.id, phone: '081234567891', siswaAktif: true,
    });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.map((d) => d.field).sort()).toEqual(['guruPembimbing', 'kampus.type', 'kelas', 'nim', 'teleponInstansi']);
  });

  it('mendaftar ke kuota SMK/SMA tanpa surat pengantar; kuota khusus mahasiswa ditolak; kategori terkunci setelah mendaftar', async () => {
    const ctx = await setup();
    const budi = await siswa(ctx);
    const forMahasiswa = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(budi.token)).send({ requestId: await ctx.quota('mahasiswa') });
    expect(forMahasiswa.status).toBe(409);
    expect(forMahasiswa.body.error.code).toBe('AUDIENCE_MISMATCH');

    const requestId = await ctx.quota('sekolah');
    const res = await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(budi.token)).send({ requestId });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ kategori: 'siswa', kampus: 'SMK Mandiri Uji', status: 'pengajuan_masuk', jenisMagang: null, periodeDiinginkan: { mulai: addDays(T, 30), selesai: addDays(T, 180) } });
    const application = await prisma.application.findFirst({ include: { students: { include: { studentDetail: true } } } });
    expect(application).toMatchObject({ source: 'siswa', suratPengajuanFileId: null });
    expect(application.students[0].studentDetail).toMatchObject({ kategori: 'siswa', kelas: 11, guruPembimbing: 'Pak Harto', teleponInstansi: '0812-7777-8888', cvFileId: null });
    const receipt = await prisma.notificationOutbox.findFirst({ where: { recipient: budi.user.email, channel: 'email' } });
    expect(receipt.subject).toBe(`Pendaftaran PKL DTECH ${application.noRegistrasi} terkirim`);
    expect(receipt.body).toContain('Sekolah: SMK Mandiri Uji');

    // HRD melihatnya di Pendaftaran mandiri beserta kelas dan telepon sekolah.
    const list = await api().get('/api/v1/application-students?source=siswa').set(auth(ctx.hrd.token));
    expect(list.body.data[0].studentDetail).toMatchObject({ kategori: 'siswa', kelas: 11, teleponInstansi: '0812-7777-8888', cv: null });

    const switched = await api().put('/api/v1/my/mahasiswa/profil').set(auth(budi.token)).send({
      nama: 'Budi Siswa', nim: '2201009', kampus, majorId: ctx.major.id, jenjang: 's1', semester: 2, phone: '081234567891', teleponInstansi: '0298-321456', mahasiswaAktif: true,
    });
    expect(switched.status).toBe(409);
  });

  it('diterima: siswa menerima email PKL, sekolah dikabari lewat WhatsApp ke telepon sekolah beserta surat balasan', async () => {
    const ctx = await setup();
    const budi = await siswa(ctx);
    await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(budi.token)).send({ requestId: await ctx.quota('semua') });
    const applicant = await prisma.applicationStudent.findFirst();
    await prisma.applicationStudent.update({ where: { id: applicant.id }, data: { status: 'interview' } });
    const { env } = await import('../src/config/env.js');
    const before = { ...env.whatsapp };
    Object.assign(env.whatsapp, { baseUrl: 'http://gowa.test', username: 'epkl', password: 'rahasia', deviceId: 'epkl', delayMs: 0 });
    try {
      const res = await api().post(`/api/v1/application-students/${applicant.id}/accept`).set(auth(ctx.hrd.token))
        .send({ divisionId: ctx.division.id, tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 120) });
      expect(res.status).toBe(200);
    } finally {
      Object.assign(env.whatsapp, before);
    }
    const toStudent = await prisma.notificationOutbox.findFirst({ where: { recipient: budi.user.email, channel: 'email', relatedType: 'letter' } });
    expect(toStudent.subject).toMatch(/^Selamat, Anda diterima PKL di DTECH: /);
    const toSchool = await prisma.notificationOutbox.findFirst({ where: { recipient: '6281277778888', channel: 'whatsapp' } });
    expect(toSchool.subject).toMatch(/^Budi Siswa diterima PKL di DTECH$/);
    expect(toSchool.body).toContain('Halo SMK Mandiri Uji');
    expect(toSchool.body).toContain('Budi Siswa, siswa SMK Mandiri Uji, mendaftar PKL sendiri');
    expect(toSchool.body).toContain('Guru pembimbing yang dicantumkan: Pak Harto.');
    expect(toSchool.payload.attachments).toHaveLength(1);
  });
});

// Salah pilih jenis akun (permintaan pengguna 2026-11-17): bisa dibatalkan selama belum pernah mendaftar.
describe('membatalkan pilihan jenis akun', () => {
  it('kembali menjadi akun tanpa instansi beserta profilnya; setelah mendaftar tidak bisa', async () => {
    const ctx = await setup();
    const fresh = await loginAs('pemohon');
    await api().post('/api/v1/my/mahasiswa/akun').set(auth(fresh.token)).send({ jenis: 'siswa' });
    const cancel = await api().post('/api/v1/my/mahasiswa/akun/batal').set(auth(fresh.token));
    expect(cancel.status).toBe(200);
    expect(cancel.body.data).toEqual({ role: 'pemohon' });
    expect((await prisma.user.findUnique({ where: { id: fresh.user.id } })).role).toBe('pemohon');

    const mhs = await student(ctx);
    expect(await prisma.studentProfile.count({ where: { userId: mhs.user.id } })).toBe(1);
    const surat = await upload(mhs.user, 'surat_pengajuan');
    await api().post('/api/v1/my/mahasiswa/lamaran').set(auth(mhs.token)).send(applyBody(await ctx.quota('mahasiswa'), surat));
    const locked = await api().post('/api/v1/my/mahasiswa/akun/batal').set(auth(mhs.token));
    expect(locked.status).toBe(409);
    expect((await prisma.user.findUnique({ where: { id: mhs.user.id } })).role).toBe('mahasiswa');

    const tanpaLamaran = await student(ctx);
    expect((await api().post('/api/v1/my/mahasiswa/akun/batal').set(auth(tanpaLamaran.token))).status).toBe(200);
    expect(await prisma.studentProfile.count({ where: { userId: tanpaLamaran.user.id } })).toBe(0);
  });
});
