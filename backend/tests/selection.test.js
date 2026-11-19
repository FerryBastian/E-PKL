import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mailTransport } from '../src/config/mail.js';
import { prisma } from '../src/config/prisma.js';
import { processOutbox } from '../src/modules/notifications/notifications.service.js';
import { resolveStoredPath } from '../src/modules/files/files.service.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createMou, createSchool, createUser, inboxOf, loginAs, resetDb } from './helpers.js';

const T = today();
const YEAR = T.slice(0, 4);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][Number(T.slice(5, 7)) - 1];
const d = (s) => new Date(`${s}T00:00:00Z`);
const future = () => new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

beforeEach(resetDb);
afterEach(() => vi.restoreAllMocks());

async function setup({ jumlah = 1, applicants = 2 } = {}) {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const workshop = await prisma.workshop.create({ data: { divisionId: division.id, name: 'WS Perakitan' } });
  const pic = await createUser('divisi', { divisionId: division.id });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const quota = await prisma.placementRequest.create({
    data: {
      nomor: 'REQ-2099-0001', divisionId: division.id, workshopId: workshop.id, picUserId: pic.id, jumlah, jenis: 'rutin', status: 'dibuka', alasan: 'x',
      periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 200)), batasPendaftaran: d(addDays(T, 10)), majors: { create: [{ majorId: major.id }] },
    },
  });
  const school = await createSchool({ name: 'SMK Bermou' });
  await createMou(school.id, { tanggalMulai: addDays(T, -10), tanggalBerakhir: addDays(T, 300) });
  const surat = await createFile('surat_pengajuan');
  const application = await prisma.application.create({
    data: {
      noRegistrasi: `REG-${YEAR}-0001`, requestId: quota.id, schoolId: school.id, source: 'sekolah', contactName: 'Bu Guru', contactEmail: 'guru@smk.test',
      contactPhone: '0811', suratPengajuanFileId: surat.id,
      students: {
        create: Array.from({ length: applicants }, (_, i) => ({
          noRegistrasiPeserta: `REG-${YEAR}-0001-0${i + 1}`, nama: `Siswa ${i + 1}`, majorId: major.id, nisnNim: `00000000${i + 1}`,
          email: `siswa${i + 1}@uji.test`, phone: '0812',
        })),
      },
    },
    include: { students: { orderBy: { id: 'asc' } } },
  });
  const hrd = await loginAs('hrd');
  return { division, workshop, major, quota, school, application, students: application.students, hrd };
}

const schedule = (ctx, id, body = {}) => api().post(`/api/v1/application-students/${id}/interviews`).set(auth(ctx.hrd.token))
  .send({ scheduledAt: future(), zoomUrl: 'https://zoom.us/j/123456789', ...body });
const accept = (ctx, id, body = {}) => api().post(`/api/v1/application-students/${id}/accept`).set(auth(ctx.hrd.token))
  .send({ divisionId: ctx.division.id, workshopId: ctx.workshop.id, tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 200), ...body });

describe('Master List Pengajuan', () => {
  it('satu baris per pelamar dengan filter dan hanya untuk HRD/admin', async () => {
    const ctx = await setup({ applicants: 3 });
    const list = await api().get('/api/v1/application-students').set(auth(ctx.hrd.token));
    expect(list.body.meta.total).toBe(3);
    expect(list.body.data[0]).toMatchObject({ nama: 'Siswa 1', status: 'pengajuan_masuk', application: { school: { name: 'SMK Bermou' }, request: { division: { name: 'Produksi' } } } });
    const q = async (query) => (await api().get(`/api/v1/application-students?${query}`).set(auth(ctx.hrd.token))).body.meta.total;
    expect(await q(`schoolId=${ctx.school.id}&majorId=${ctx.major.id}&divisionId=${ctx.division.id}&requestId=${ctx.quota.id}`)).toBe(3);
    expect(await q(`periode=${addDays(T, 30).slice(0, 7)}`)).toBe(3);
    expect(await q('periode=2000-01')).toBe(0);
    expect(await q('search=Siswa 2')).toBe(1);
    expect(await q('status=interview')).toBe(0);
    for (const role of ['divisi', 'pemohon']) {
      const { token } = await loginAs(role);
      expect((await api().get('/api/v1/application-students').set(auth(token))).status).toBe(403);
    }
  });
});

describe('interview', () => {
  it('jadwal pertama memindahkan ke Interview, jadwal ulang menggantikan jadwal lama, kehadiran dicatat sekali', async () => {
    const ctx = await setup();
    const id = ctx.students[0].id;
    expect((await schedule(ctx, id, { scheduledAt: new Date(Date.now() - 1000).toISOString() })).body.error.details[0].field).toBe('scheduledAt');
    expect((await schedule(ctx, id, { zoomUrl: 'zoom.us/j/1' })).body.error.details[0].field).toBe('zoomUrl');

    const first = await schedule(ctx, id);
    expect(first.status).toBe(201);
    expect(first.body.data.status).toBe('interview');
    const invite = await prisma.notificationOutbox.findFirst({ where: { recipient: 'siswa1@uji.test' } });
    expect(invite.subject).toMatch(/^Undangan interview PKL DTECH: /);
    expect(invite.body).toContain('interview PKL di PT DTech Inovasi Indonesia untuk penempatan');
    expect(invite.body).toContain('https://zoom.us/j/123456789');

    const again = await schedule(ctx, id, { zoomUrl: 'https://zoom.us/j/999' });
    expect(again.body.data.interviews.map((i) => i.status)).toEqual(['dijadwalkan', 'dijadwal_ulang']);
    expect((await prisma.notificationOutbox.findFirst({ where: { recipient: 'siswa1@uji.test' }, orderBy: { id: 'desc' } })).body).toContain('menggantikan jadwal interview sebelumnya');

    const current = again.body.data.interviews[0].id;
    const attended = await api().patch(`/api/v1/interviews/${current}`).set(auth(ctx.hrd.token)).send({ status: 'hadir' });
    expect(attended.body.data.interviews[0].status).toBe('hadir');
    expect((await api().patch(`/api/v1/interviews/${current}`).set(auth(ctx.hrd.token)).send({ status: 'tidak_hadir' })).status).toBe(409);
  });

  it('interview pertama dari instansi tanpa MOU aktif diberitahukan sekali ke HRD lewat notifikasi aplikasi, tanpa email', async () => {
    const ctx = await setup({ applicants: 2 });
    const [a, b] = ctx.students.map((s) => s.id);
    await prisma.school.update({ where: { id: ctx.school.id }, data: { selfRegistered: true, contactName: 'Bu Guru', contactEmail: 'guru@smk.test' } });
    await prisma.mou.updateMany({ where: { schoolId: ctx.school.id }, data: { status: 'kedaluwarsa' } });
    await schedule(ctx, a);
    await schedule(ctx, b);
    expect(await prisma.notificationOutbox.count({ where: { recipient: ctx.hrd.user.email } })).toBe(0);
    const notes = await inboxOf(ctx.hrd.user.id, 'instansi-baru');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ judul: `Instansi baru tanpa MOU: ${ctx.school.name}`, tautan: `/sekolah/${ctx.school.id}` });
    expect(notes[0].isi).toContain('lewat akun Bu Guru');
  });
});

describe('penerimaan', () => {
  it('kehadiran interview yang sudah dicatat tidak berubah saat pelamar diterima', async () => {
    const ctx = await setup();
    const id = ctx.students[0].id;
    const { body } = await schedule(ctx, id);
    await api().patch(`/api/v1/interviews/${body.data.interviews[0].id}`).set(auth(ctx.hrd.token)).send({ status: 'hadir' });

    const res = await accept(ctx, id);
    expect(res.body.data.interviews.map((i) => i.status)).toEqual(['hadir']);
  });

  it('membuat peserta, menandai kuota terpenuhi, dan mengirim surat balasan bernomor', async () => {
    const ctx = await setup({ jumlah: 1 });
    const id = ctx.students[0].id;
    expect((await accept(ctx, id)).body.error.code).toBe('INVALID_TRANSITION');
    await schedule(ctx, id);
    expect((await accept(ctx, id, { tanggalSelesai: addDays(T, 10) })).body.error.details[0].field).toBe('tanggalSelesai');

    const res = await accept(ctx, id);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('diterima');
    expect(res.body.data.participant).toMatchObject({ kodePeserta: `PKL-${YEAR}-0001`, status: 'menunggu_data', tanggalMasuk: addDays(T, 30), workshop: { name: 'WS Perakitan' } });
    expect(res.body.data.kuota).toEqual({ jumlah: 1, terisi: 1 });
    expect((await prisma.placementRequest.findUnique({ where: { id: ctx.quota.id } })).status).toBe('terpenuhi');
    // Lowongan yang sudah terisi penuh hilang dari portal publik, termasuk halaman detailnya.
    expect((await api().get('/api/v1/public/quotas')).body.data.map((q) => q.id)).not.toContain(ctx.quota.id);
    expect((await api().get(`/api/v1/public/quotas/${ctx.quota.id}`)).status).toBe(404);

    // Jadwal yang belum dicatat kehadirannya tidak boleh tetap terbuka setelah pelamar diterima.
    expect(res.body.data.interviews.map((i) => i.status)).toEqual(['dijadwal_ulang']);

    const [letter] = res.body.data.letters;
    expect(letter).toMatchObject({ type: 'balasan', nomor: `11.001/DTECH-HRD/${ROMAN}/${YEAR}`, status: 'terkirim' });
    expect(letter.deliveries.map((x) => x.recipient).sort()).toEqual(['guru@smk.test', 'siswa1@uji.test']);
    const file = await prisma.file.findUnique({ where: { id: letter.fileId } });
    expect(readFileSync(resolveStoredPath(file.storedPath)).subarray(0, 5).toString()).toBe('%PDF-');
    const studentMail = await prisma.notificationOutbox.findFirst({ where: { recipient: 'siswa1@uji.test', subject: { startsWith: 'Selamat' } } });
    expect(studentMail.subject).toBe(`Selamat, Anda diterima PKL di DTECH: PKL-${YEAR}-0001`);
    const schoolMail = await prisma.notificationOutbox.findFirst({ where: { recipient: 'guru@smk.test', subject: { startsWith: 'Surat balasan' } } });
    expect(schoolMail.body).toContain(`/pendaftaran/${res.body.data.application.id}`);
    expect(schoolMail.body.startsWith('Halo SMK Bermou,')).toBe(true);
    const dataLink = await prisma.notificationOutbox.findFirst({ where: { recipient: 'siswa1@uji.test', subject: { startsWith: 'Lengkapi data diri' } } });
    expect(dataLink.payload.sensitive).toBe(true);
    expect(dataLink.body).toMatch(/\/data-diri\/[\w-]+/);
    expect(studentMail.payload.attachments).toEqual([letter.fileId]);

    const actions = (await prisma.auditLog.findMany({ orderBy: { id: 'asc' } })).map((l) => `${l.entity}:${l.action}`);
    expect(actions).toEqual(expect.arrayContaining(['application_students:status', 'participants:create', 'placement_requests:fulfilled']));

    // Kuota penuh: pelamar lain tidak bisa diterima.
    await schedule(ctx, ctx.students[1].id);
    expect((await accept(ctx, ctx.students[1].id)).body.error.code).toBe('QUOTA_FULL');
  });

  it('instansi tanpa MOU aktif: tetap bisa diterima, email instansi meminta MOU, Monitoring mendaftar instansinya', async () => {
    const ctx = await setup({ jumlah: 2 });
    const [{ id }] = ctx.students;
    expect((await schedule(ctx, id)).status).toBe(201);
    await prisma.mou.updateMany({ where: { schoolId: ctx.school.id }, data: { status: 'kedaluwarsa' } });
    expect((await api().get(`/api/v1/application-students/${id}`).set(auth(ctx.hrd.token))).body.data.mouAktif).toBe(false);
    const res = await accept(ctx, id);
    expect(res.status).toBe(200);
    expect(await prisma.participant.count()).toBe(1);

    const mail = (recipient) => prisma.notificationOutbox.findFirst({ where: { recipient, channel: 'email', relatedType: 'letter' } });
    expect((await mail('guru@smk.test')).body).toContain('MOU wajib dilengkapi: unggah MOU yang sudah ditandatangani di halaman Identitas instansi');
    // Siswa SMK tidak bisa mengurus MOU, jadi emailnya tanpa catatan MOU.
    expect((await mail('siswa1@uji.test')).body).not.toContain('MOU');

    const dashboard = await api().get('/api/v1/dashboard/summary').set(auth(ctx.hrd.token));
    expect(dashboard.body.data.tanpaMou).toEqual({ total: 1, items: [{ school: { id: ctx.school.id, name: ctx.school.name }, peserta: 1 }] });

    // Setelah MOU aktif, instansinya hilang dari daftar dan email penerimaan berikutnya tanpa catatan MOU.
    await prisma.mou.updateMany({ where: { schoolId: ctx.school.id }, data: { status: 'aktif' } });
    expect((await api().get('/api/v1/dashboard/summary').set(auth(ctx.hrd.token))).body.data.tanpaMou.total).toBe(0);
    await schedule(ctx, ctx.students[1].id);
    expect((await accept(ctx, ctx.students[1].id)).status).toBe(200);
    expect((await prisma.notificationOutbox.findMany({ where: { recipient: 'guru@smk.test', channel: 'email', relatedType: 'letter' }, orderBy: { id: 'desc' } }))[0].body).not.toContain('MOU');
  });

  it('dua penerimaan bersamaan pada sisa kuota 1 hanya meloloskan satu', async () => {
    const ctx = await setup({ jumlah: 1, applicants: 2 });
    for (const s of ctx.students) await schedule(ctx, s.id);
    const results = await Promise.all(ctx.students.map((s) => accept(ctx, s.id)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(results.find((r) => r.status === 409).body.error.code).toBe('QUOTA_FULL');
    expect(await prisma.participant.count()).toBe(1);
    expect(await prisma.letter.count()).toBe(1);
    expect(await prisma.applicationStudent.count({ where: { status: 'diterima' } })).toBe(1);
  });

  it('nomor surat unik dan berurutan; sisa kuota di portal berkurang', async () => {
    const ctx = await setup({ jumlah: 3, applicants: 2 });
    for (const s of ctx.students) await schedule(ctx, s.id);
    const nomor = [];
    for (const s of ctx.students) nomor.push((await accept(ctx, s.id)).body.data.letters[0].nomor);
    expect(nomor).toEqual([`11.001/DTECH-HRD/${ROMAN}/${YEAR}`, `11.002/DTECH-HRD/${ROMAN}/${YEAR}`]);
    const quota = (await api().get('/api/v1/public/quotas')).body.data[0];
    expect(quota).toMatchObject({ jumlah: 3, sisa: 1 });
    const letters = await api().get('/api/v1/letters?type=balasan').set(auth(ctx.hrd.token));
    expect(letters.body.meta.total).toBe(2);
    expect(letters.body.data[0].deliveries[0].status).toBe('pending');
    // Jumlah per jenis untuk filter Asal surat: mengabaikan filter jenis, tetapi mengikuti filter lain.
    expect(letters.body.meta.typeCounts).toEqual({ balasan: 2 });
    const drafts = await api().get('/api/v1/letters?status=draft').set(auth(ctx.hrd.token));
    expect(drafts.body.meta.typeCounts).toEqual({});
    const other = await api().get('/api/v1/letters?type=permohonan').set(auth(ctx.hrd.token));
    expect(other.body.meta).toMatchObject({ total: 0, typeCounts: { balasan: 2 } });
  });

  // Workflow bagian 12: setiap surat punya pembuat, penyetuju, dan riwayat pengiriman (daftar Surat, 2026-11-18).
  it('daftar surat menyebut pembuat dan penyetuju, dan penerima untuk surat yang belum terkirim', async () => {
    const ctx = await setup({ jumlah: 2, applicants: 1 });
    await schedule(ctx, ctx.students[0].id);
    await accept(ctx, ctx.students[0].id);
    const list = async () => (await api().get('/api/v1/letters?type=balasan').set(auth(ctx.hrd.token))).body.data[0];
    const sent = await list();
    const hrd = await prisma.user.findUnique({ where: { id: sent.createdBy } });
    expect(sent).toMatchObject({ status: 'terkirim', penerima: null, pembuat: { id: hrd.id, name: hrd.name }, penyetuju: { id: hrd.id, name: hrd.name } });
    const tujuan = sent.deliveries.map((d) => d.recipient).sort();
    expect(tujuan.length).toBeGreaterThan(0);

    // Surat yang belum terkirim membawa daftar email tujuannya, sama dengan yang dipakai saat mengirim.
    await prisma.letter.update({ where: { id: sent.id }, data: { status: 'disetujui' } });
    expect((await list()).penerima.sort()).toEqual(tujuan);
  });

  it('urutan antrean menaruh surat yang masih perlu ditindak di atas, lintas halaman', async () => {
    const ctx = await setup({ jumlah: 3, applicants: 3 });
    const nomor = [];
    for (const s of ctx.students) {
      await schedule(ctx, s.id);
      nomor.push((await accept(ctx, s.id)).body.data.letters[0].nomor);
    }
    const [lama, tengah, baru] = nomor;
    await prisma.letter.updateMany({ where: { nomor: lama }, data: { status: 'disetujui' } });
    await prisma.letter.updateMany({ where: { nomor: tengah }, data: { status: 'draft' } });

    const list = async (query) => (await api().get(`/api/v1/letters?${query}`).set(auth(ctx.hrd.token))).body.data.map((l) => l.nomor);
    expect(await list('sort=antrean')).toEqual([tengah, lama, baru]);
    expect(await list('sort=antrean&limit=2')).toEqual([tengah, lama]);
    expect(await list('sort=antrean&limit=2&page=2')).toEqual([baru]);
    expect(await list('sort=-createdAt')).toEqual([baru, tengah, lama]);
  });

  it('worker mengirim surat balasan sebagai lampiran PDF', async () => {
    const ctx = await setup();
    await schedule(ctx, ctx.students[0].id);
    await accept(ctx, ctx.students[0].id);
    const sent = [];
    vi.spyOn(mailTransport, 'sendMail').mockImplementation(async (message) => { sent.push(message); return {}; });
    await processOutbox();
    const withAttachment = sent.filter((m) => m.attachments.length);
    expect(withAttachment.map((m) => m.to).sort()).toEqual(['guru@smk.test', 'siswa1@uji.test']);
    expect(withAttachment[0].attachments[0]).toMatchObject({ contentType: 'application/pdf' });
    expect(withAttachment[0].attachments[0].filename).toMatch(/^Surat-balasan-11\.001-DTECH-HRD-/);
    expect(existsSync(withAttachment[0].attachments[0].path)).toBe(true);
  });
});

describe('penolakan', () => {
  it('alasan wajib, jadwal interview dibatalkan, pelamar dan pemohon diberi tahu', async () => {
    const ctx = await setup();
    const id = ctx.students[0].id;
    await schedule(ctx, id);
    expect((await api().post(`/api/v1/application-students/${id}/reject`).set(auth(ctx.hrd.token)).send({})).status).toBe(400);
    const res = await api().post(`/api/v1/application-students/${id}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'Tidak hadir interview.' });
    expect(res.body.data).toMatchObject({ status: 'ditolak', rejectReason: 'Tidak hadir interview.' });
    expect(res.body.data.interviews[0].status).toBe('dijadwal_ulang');
    const mails = await prisma.notificationOutbox.findMany({ where: { subject: { startsWith: 'Hasil seleksi PKL' } } });
    expect(mails.map((m) => m.recipient).sort()).toEqual(['guru@smk.test', 'siswa1@uji.test']);
    // Siswa dan instansi menerima pesan masing-masing berisi penolakan dan alasannya saja (permintaan klien 2026-11-12);
    // tidak ada "terima kasih atas minat <nama penerima sendiri>" dan tidak ada ajakan mendaftar ke lowongan lain.
    const toStudent = mails.find((m) => m.recipient === 'siswa1@uji.test');
    expect(toStudent.body).toContain('Terima kasih telah mengikuti seleksi PKL di PT DTech Inovasi Indonesia');
    expect(toStudent.body).toContain('Alasan: Tidak hadir interview.');
    expect(toStudent.body).not.toMatch(/lowongan lain|tetap bisa/);
    const toSchool = mails.find((m) => m.recipient === 'guru@smk.test');
    expect(toSchool.body).toContain(`Pengajuan PKL untuk ${ctx.students[0].nama} (nomor registrasi`);
    expect(toSchool.body).toContain('Alasan: Tidak hadir interview.');
    expect(toSchool.body).not.toMatch(/lowongan lain|tetap bisa|cari-lowongan/);
    expect((await accept(ctx, id)).body.error.code).toBe('INVALID_TRANSITION');
    // Pengajuan Masuk boleh langsung ditolak tanpa interview.
    expect((await api().post(`/api/v1/application-students/${ctx.students[1].id}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'Jurusan kurang sesuai.' })).status).toBe(200);
  });
});

describe('Master List per kuota', () => {
  it('satu kelompok per kuota dengan sisa kursi dan jumlah per status, kuota yang masih menunggu keputusan di atas', async () => {
    const ctx = await setup({ jumlah: 3, applicants: 3 });
    // Kuota kedua yang semua pelamarnya sudah diputuskan.
    const other = await prisma.placementRequest.create({
      data: {
        nomor: 'REQ-2099-0002', divisionId: ctx.division.id, picUserId: ctx.quota.picUserId, jumlah: 2, jenis: 'rutin', status: 'dibuka', alasan: 'x',
        periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 200)), batasPendaftaran: d(addDays(T, 10)),
      },
    });
    await prisma.application.create({
      data: {
        noRegistrasi: `REG-${YEAR}-0002`, requestId: other.id, schoolId: ctx.school.id, source: 'sekolah', contactName: 'Bu Guru', contactEmail: 'guru@smk.test',
        contactPhone: '0811', suratPengajuanFileId: (await createFile('surat_pengajuan')).id, submittedAt: new Date(),
        students: { create: [{ noRegistrasiPeserta: `REG-${YEAR}-0002-01`, nama: 'Siswa Lain', majorId: ctx.major.id, nisnNim: '0000000099', email: 'lain@uji.test', phone: '0812', status: 'ditolak' }] },
      },
    });
    await schedule(ctx, ctx.students[0].id);

    const get = (query = '') => api().get(`/api/v1/application-students/groups?${query}`).set(auth(ctx.hrd.token));
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ total: 2, statusCounts: { pengajuan_masuk: 2, interview: 1, ditolak: 1 } });
    expect(res.body.data.map((g) => g.request.nomor)).toEqual(['REQ-2099-0001', 'REQ-2099-0002']);
    expect(res.body.data[0]).toMatchObject({
      total: 3, statusCounts: { pengajuan_masuk: 2, interview: 1 },
      request: { jumlah: 3, terisi: 0, division: { name: 'Produksi' }, workshop: { name: 'WS Perakitan' } },
    });
    // Filter status menyaring kelompok, tetapi kepala kelompok tetap menghitung semua status kuota itu.
    const interview = await get('status=interview');
    expect(interview.body.data).toHaveLength(1);
    expect(interview.body.data[0]).toMatchObject({ total: 1, statusCounts: { pengajuan_masuk: 2, interview: 1 } });
    expect((await get('search=Siswa Lain')).body.data.map((g) => g.request.nomor)).toEqual(['REQ-2099-0002']);
    const { token } = await loginAs('divisi');
    expect((await api().get('/api/v1/application-students/groups').set(auth(token))).status).toBe(403);
  });
});

// Pendaftaran instansi dan Pendaftaran mandiri dipisah (permintaan pengguna 2026-11-17).
describe('Pendaftaran instansi dan mandiri', () => {
  it('saringan asal memisahkan pelamar instansi dan mahasiswa mandiri; kelompok per instansi hanya memuat pengajuan instansi', async () => {
    const ctx = await setup({ jumlah: 5, applicants: 2 });
    const kampus = await createSchool({ name: 'Universitas Uji', type: 'universitas' });
    const surat = async () => (await createFile('surat_pengajuan')).id;
    // Instansi kedua yang semua pelamarnya sudah diputuskan, dan satu mahasiswa yang mendaftar sendiri dari kampus.
    const smk2 = await createSchool({ name: 'SMK Kedua' });
    await prisma.application.create({
      data: {
        noRegistrasi: `REG-${YEAR}-0002`, requestId: ctx.quota.id, schoolId: smk2.id, source: 'sekolah', contactName: 'Pak Guru', contactEmail: 'pak@smk2.test',
        contactPhone: '0811', suratPengajuanFileId: await surat(), submittedAt: new Date(),
        students: { create: [{ noRegistrasiPeserta: `REG-${YEAR}-0002-01`, nama: 'Siswa Dua', majorId: ctx.major.id, nisnNim: '0000000098', email: 'dua@uji.test', phone: '0812', status: 'ditolak' }] },
      },
    });
    const cv = await createFile('cv');
    const ktm = await createFile('ktm');
    await prisma.application.create({
      data: {
        noRegistrasi: `REG-${YEAR}-0003`, requestId: ctx.quota.id, schoolId: kampus.id, source: 'siswa', contactName: 'Rina', contactEmail: 'rina@uji.test',
        contactPhone: '0811', suratPengajuanFileId: await surat(),
        students: {
          create: [{
            noRegistrasiPeserta: `REG-${YEAR}-0003-01`, nama: 'Rina Mandiri', majorId: ctx.major.id, nisnNim: '2201001', email: 'rina@uji.test', phone: '0812',
            studentDetail: { create: { jenjang: 's1', semester: 6, cvFileId: cv.id, ktmFileId: ktm.id, jenisMagang: 'mandiri', periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 120)) } },
          }],
        },
      },
    });
    const get = (path, query = '') => api().get(`/api/v1/application-students${path}?${query}`).set(auth(ctx.hrd.token));

    const mandiri = await get('', 'source=siswa');
    expect(mandiri.body.data.map((a) => a.nama)).toEqual(['Rina Mandiri']);
    expect(mandiri.body.data[0].studentDetail).toMatchObject({ jenjang: 's1', semester: 6, cv: { id: cv.id }, ktm: { id: ktm.id } });
    expect(mandiri.body.meta.statusCounts).toEqual({ pengajuan_masuk: 1 });
    expect((await get('', 'source=sekolah')).body.meta.total).toBe(3);

    const groups = await get('/schools');
    expect(groups.status).toBe(200);
    // Kampus mahasiswa mandiri tidak ikut; instansi yang masih punya pelamar menunggu keputusan di atas.
    expect(groups.body.data.map((g) => g.school.name)).toEqual(['SMK Bermou', 'SMK Kedua']);
    expect(groups.body.data[0]).toMatchObject({ total: 2, pengajuan: 1, statusCounts: { pengajuan_masuk: 2 } });
    expect(groups.body.meta).toMatchObject({ total: 2, statusCounts: { pengajuan_masuk: 2, ditolak: 1 } });
    expect((await get('/schools', 'status=ditolak')).body.data.map((g) => g.school.name)).toEqual(['SMK Kedua']);
    const { token } = await loginAs('divisi');
    expect((await api().get('/api/v1/application-students/schools').set(auth(token))).status).toBe(403);
  });
});

describe('aksi massal', () => {
  const bulk = (ctx, action, body) => api().post(`/api/v1/application-students/bulk/${action}`).set(auth(ctx.hrd.token)).send(body);

  it('menjadwalkan interview beberapa pelamar sekaligus; yang sudah Interview dilaporkan gagal tanpa membatalkan yang lain', async () => {
    const ctx = await setup({ applicants: 3 });
    const [a, b, c] = ctx.students.map((s) => s.id);
    await schedule(ctx, c);
    const body = { ids: [a, b, c], scheduledAt: future(), zoomUrl: 'https://zoom.us/j/555' };
    expect((await bulk(ctx, 'interviews', { ...body, ids: [] })).status).toBe(400);
    expect((await bulk(ctx, 'interviews', { ...body, ids: [a, a] })).status).toBe(400);
    expect((await bulk(ctx, 'interviews', { ...body, scheduledAt: new Date(Date.now() - 1000).toISOString() })).body.error.details[0].field).toBe('scheduledAt');

    const res = await bulk(ctx, 'interviews', body);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('2 calon peserta PKL dijadwalkan interview dan diundang lewat email, 1 gagal.');
    expect(res.body.data.berhasil).toEqual([a, b]);
    expect(res.body.data.gagal).toEqual([{ id: c, nama: 'Siswa 3', message: 'Sudah berstatus Interview. Jadwal ulang dari detail calon peserta PKL.' }]);
    const statuses = await prisma.applicationStudent.findMany({ where: { id: { in: [a, b] } }, select: { status: true } });
    expect(statuses.map((s) => s.status)).toEqual(['interview', 'interview']);
    const invites = await prisma.notificationOutbox.findMany({ where: { body: { contains: 'https://zoom.us/j/555' } } });
    expect(invites.map((m) => m.recipient).sort()).toEqual(['siswa1@uji.test', 'siswa2@uji.test']);
    expect(await prisma.auditLog.count({ where: { entity: 'application_students', action: 'status', entityId: { in: [a, b] } } })).toBe(2);
  });

  it('menolak beberapa pelamar dengan satu alasan; yang sudah diputuskan atau tidak ada dilaporkan gagal', async () => {
    const ctx = await setup({ applicants: 3 });
    const [a, b, c] = ctx.students.map((s) => s.id);
    await api().post(`/api/v1/application-students/${c}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'x' });
    expect((await bulk(ctx, 'reject', { ids: [a] })).status).toBe(400);

    const res = await bulk(ctx, 'reject', { ids: [a, b, c, 999999], alasan: 'Kuota sudah terpenuhi.' });
    expect(res.status).toBe(200);
    expect(res.body.data.berhasil).toEqual([a, b]);
    expect(res.body.data.gagal.map((g) => [g.id, g.nama])).toEqual([[c, 'Siswa 3'], [999999, null]]);
    const rows = await prisma.applicationStudent.findMany({ where: { id: { in: [a, b] } }, select: { status: true, rejectReason: true } });
    expect(rows).toEqual([{ status: 'ditolak', rejectReason: 'Kuota sudah terpenuhi.' }, { status: 'ditolak', rejectReason: 'Kuota sudah terpenuhi.' }]);
    const { token } = await loginAs('divisi');
    expect((await api().post('/api/v1/application-students/bulk/reject').set(auth(token)).send({ ids: [a], alasan: 'x' })).status).toBe(403);
  });
});

describe('hasil seleksi di lonceng akun instansi (2026-11-19)', () => {
  it('diterima dan ditolak sampai ke akun instansi yang disetujui dan pengirim pengajuannya, bukan ke instansi lain', async () => {
    const ctx = await setup();
    const rekan = await createUser('pemohon', { schoolId: ctx.school.id });
    const pengirim = await createUser('pemohon', { schoolId: ctx.school.id, schoolVerifiedAt: null });
    const lain = await createUser('pemohon', { schoolId: (await createSchool()).id });
    await prisma.application.update({ where: { id: ctx.application.id }, data: { submittedByUserId: pengirim.id } });
    const [a, b] = ctx.students.map((s) => s.id);
    await schedule(ctx, a);
    await accept(ctx, a);
    await api().post(`/api/v1/application-students/${b}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'Jurusan kurang sesuai.' });

    const titles = async (user) => (await inboxOf(user.id, 'hasil-seleksi-instansi')).map((n) => n.judul).sort();
    const expected = ['Siswa 1 diterima PKL', 'Siswa 2 tidak lolos seleksi'];
    expect(await titles(rekan)).toEqual(expected);
    expect(await titles(pengirim)).toEqual(expected);
    expect(await titles(lain)).toEqual([]);
    const [rejected] = await inboxOf(rekan.id, 'hasil-seleksi-instansi');
    expect(rejected).toMatchObject({ isi: expect.stringContaining('Alasan: Jurusan kurang sesuai.'), tautan: `/pendaftaran/${ctx.application.id}` });
  });
});

