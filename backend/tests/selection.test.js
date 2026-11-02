import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mailTransport } from '../src/config/mail.js';
import { prisma } from '../src/config/prisma.js';
import { processOutbox } from '../src/modules/notifications/notifications.service.js';
import { resolveStoredPath } from '../src/modules/files/files.service.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createMou, createSchool, createUser, loginAs, resetDb } from './helpers.js';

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
    expect(invite.subject).toMatch(/^Undangan interview PKL: /);
    expect(invite.body).toContain('https://zoom.us/j/123456789');

    const again = await schedule(ctx, id, { zoomUrl: 'https://zoom.us/j/999' });
    expect(again.body.data.interviews.map((i) => i.status)).toEqual(['dijadwalkan', 'dijadwal_ulang']);
    expect((await prisma.notificationOutbox.findFirst({ where: { recipient: 'siswa1@uji.test' }, orderBy: { id: 'desc' } })).body).toContain('menggantikan jadwal interview sebelumnya');

    const current = again.body.data.interviews[0].id;
    const attended = await api().patch(`/api/v1/interviews/${current}`).set(auth(ctx.hrd.token)).send({ status: 'hadir' });
    expect(attended.body.data.interviews[0].status).toBe('hadir');
    expect((await api().patch(`/api/v1/interviews/${current}`).set(auth(ctx.hrd.token)).send({ status: 'tidak_hadir' })).status).toBe(409);
  });
});

describe('penerimaan', () => {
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

    const [letter] = res.body.data.letters;
    expect(letter).toMatchObject({ type: 'balasan', nomor: `001/BLS/PKL-HRD/${ROMAN}/${YEAR}`, status: 'terkirim' });
    expect(letter.deliveries.map((x) => x.recipient).sort()).toEqual(['guru@smk.test', 'siswa1@uji.test']);
    const file = await prisma.file.findUnique({ where: { id: letter.fileId } });
    expect(readFileSync(resolveStoredPath(file.storedPath)).subarray(0, 5).toString()).toBe('%PDF-');
    const studentMail = await prisma.notificationOutbox.findFirst({ where: { recipient: 'siswa1@uji.test', subject: { startsWith: 'Selamat' } } });
    expect(studentMail.subject).toBe(`Selamat, Anda diterima PKL: PKL-${YEAR}-0001`);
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

  it('instansi tanpa MOU aktif: detail menandainya dan penerimaan ditolak sampai MOU aktif', async () => {
    const ctx = await setup();
    const [{ id }] = ctx.students;
    expect((await schedule(ctx, id)).status).toBe(201);
    await prisma.mou.updateMany({ where: { schoolId: ctx.school.id }, data: { status: 'kedaluwarsa' } });
    expect((await api().get(`/api/v1/application-students/${id}`).set(auth(ctx.hrd.token))).body.data.mouAktif).toBe(false);
    const res = await accept(ctx, id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MOU_INACTIVE');
    expect(await prisma.participant.count()).toBe(0);

    await prisma.mou.updateMany({ where: { schoolId: ctx.school.id }, data: { status: 'aktif' } });
    expect((await api().get(`/api/v1/application-students/${id}`).set(auth(ctx.hrd.token))).body.data.mouAktif).toBe(true);
    expect((await accept(ctx, id)).status).toBe(200);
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
    expect(nomor).toEqual([`001/BLS/PKL-HRD/${ROMAN}/${YEAR}`, `002/BLS/PKL-HRD/${ROMAN}/${YEAR}`]);
    const quota = (await api().get('/api/v1/public/quotas')).body.data[0];
    expect(quota).toMatchObject({ jumlah: 3, sisa: 1 });
    const letters = await api().get('/api/v1/letters?type=balasan').set(auth(ctx.hrd.token));
    expect(letters.body.meta.total).toBe(2);
    expect(letters.body.data[0].deliveries[0].status).toBe('pending');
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
    expect(withAttachment[0].attachments[0].filename).toMatch(/^Surat-balasan-001-BLS-PKL-HRD-/);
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
    expect((await accept(ctx, id)).body.error.code).toBe('INVALID_TRANSITION');
    // Pengajuan Masuk boleh langsung ditolak tanpa interview.
    expect((await api().post(`/api/v1/application-students/${ctx.students[1].id}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'Jurusan kurang sesuai.' })).status).toBe(200);
  });
});
