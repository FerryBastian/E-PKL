import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { enqueue, processOutbox } from '../src/modules/notifications/notifications.service.js';
import { parseCsv, toCsv } from '../src/utils/csv.js';
import { addDays, today } from '../src/utils/dates.js';
import { BROKEN_TTD, TTD, api, auth, createFile, createSchool, createUser, inboxOf, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);

beforeEach(resetDb);
afterEach(() => { env.dbis.mode = 'mock'; });

let seq = 0;
async function makeParticipant(ctx, status = 'data_lengkap') {
  seq += 1;
  const app = await prisma.application.create({
    data: {
      noRegistrasi: `REG-2099-${seq}`, requestId: ctx.quota.id, schoolId: ctx.school.id, source: 'siswa', contactName: 'x', contactEmail: `p${seq}@uji.test`, contactPhone: '0812', suratPengajuanFileId: ctx.surat.id,
      students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama: `Peserta ${seq}`, majorId: ctx.major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, phone: '0812', status: 'diterima' }] },
    },
    include: { students: true },
  });
  return prisma.participant.create({
    data: {
      kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, applicationStudentId: app.students[0].id, requestId: ctx.quota.id, nama: `Peserta ${seq}`, schoolId: ctx.school.id,
      majorId: ctx.major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(addDays(T, 30)), tanggalSelesai: d(addDays(T, 200)), divisionId: ctx.division.id, status,
    },
  });
}

async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const pic = await createUser('divisi', { divisionId: division.id });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool();
  const surat = await createFile('surat_pengajuan');
  const quota = await prisma.placementRequest.create({
    data: { nomor: 'REQ-2099-0001', divisionId: division.id, picUserId: pic.id, jumlah: 5, jenis: 'rutin', status: 'dibuka', alasan: 'x', periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 200)), batasPendaftaran: d(addDays(T, 10)) },
  });
  const hrd = await loginAs('hrd');
  return { division, major, school, surat, quota, hrd };
}

const createSession = (ctx, extra = {}) => api().post('/api/v1/orientations').set(auth(ctx.hrd.token))
  .send({ tanggal: addDays(T, 7), waktu: '08:30', lokasi: 'Ruang Training Gedung A', kontakNama: 'Bu Ani', kontakNomor: '0812-0000-1111', ...extra });
const invite = (ctx, sessionId, ids) => api().post(`/api/v1/orientations/${sessionId}/invite`).set(auth(ctx.hrd.token)).send({ participantIds: ids });
const attend = (ctx, sessionId, items) => api().patch(`/api/v1/orientations/${sessionId}/attendance`).set(auth(ctx.hrd.token)).send({ items });

describe('sesi dan undangan pembekalan', () => {
  it('membuat sesi, mengundang peserta Data Lengkap, dan mencegah undangan ganda', async () => {
    const ctx = await setup();
    expect((await createSession(ctx, { tanggal: addDays(T, -1) })).body.error.details[0].field).toBe('tanggal');
    expect((await createSession(ctx, { waktu: '8.30' })).body.error.details[0].field).toBe('waktu');
    // Kontak HRD terdiri dari nama dan nomor terpisah (2026-11-13).
    const noNumber = await createSession(ctx, { kontakNomor: 'Bu Ani' });
    expect(noNumber.body.error.details).toEqual([{ field: 'kontakNomor', message: 'Tulis nomor HP atau telepon, mis. 0812-3456-7890.' }]);
    expect((await createSession(ctx, { kontakNama: '' })).body.error.details[0].field).toBe('kontakNama');
    const session = (await createSession(ctx)).body.data;
    const ready = await makeParticipant(ctx);
    const waiting = await makeParticipant(ctx, 'menunggu_data');

    const mixed = await invite(ctx, session.id, [ready.id, waiting.id]);
    expect(mixed.status).toBe(409);
    expect(mixed.body.error.details).toEqual([{ field: `participantIds.${waiting.id}`, message: `${waiting.nama} belum berstatus Data Lengkap.` }]);

    const ok = await invite(ctx, session.id, [ready.id]);
    expect(ok.body.data.attendees).toHaveLength(1);
    expect(ok.body.data.attendees[0]).toMatchObject({ kehadiran: 'diundang', participant: { id: ready.id } });
    const mail = await prisma.notificationOutbox.findFirst({ where: { recipient: ready.email } });
    expect(mail.subject).toMatch(/^Undangan pembekalan peserta PKL DTECH: /);
    expect(mail.body).toContain('Ruang Training Gedung A');

    const second = (await createSession(ctx, { tanggal: addDays(T, 14) })).body.data;
    expect((await invite(ctx, second.id, [ready.id])).body.error.details[0].message).toMatch(/sudah diundang ke sesi pembekalan lain/);
    const list = await api().get('/api/v1/orientations?waktu=mendatang').set(auth(ctx.hrd.token));
    expect(list.body.data.map((s) => s.peserta.total)).toEqual([1, 0]);
    const belum = await api().get('/api/v1/participants?pembekalan=belum').set(auth(ctx.hrd.token));
    expect(belum.body.meta.total).toBe(0);
  });
});

describe('kehadiran dan DBIS mode mock', () => {
  it('mengubah sesi memberi tahu peserta yang diundang bila jadwal berubah, dan tercatat di audit log', async () => {
    const ctx = await setup();
    const session = (await createSession(ctx)).body.data;
    const p = await makeParticipant(ctx);
    await invite(ctx, session.id, [p.id]);
    const edit = (body) => api().patch(`/api/v1/orientations/${session.id}`).set(auth(ctx.hrd.token)).send(body);

    expect((await edit({ tanggal: addDays(T, -1) })).body.error.details[0].field).toBe('tanggal');
    const onlyNote = await edit({ catatan: 'Bawa alat tulis.' });
    expect(onlyNote.status).toBe(200);
    expect(onlyNote.body.data.catatan).toBe('Bawa alat tulis.');
    expect(await prisma.notificationOutbox.count({ where: { recipient: p.email, subject: { contains: 'Jadwal pembekalan DTECH berubah' } } })).toBe(0);

    const moved = await edit({ tanggal: addDays(T, 9), waktu: '13:00', lokasi: 'Aula Gedung B' });
    expect(moved.body.data).toMatchObject({ tanggal: addDays(T, 9), waktu: '13:00', lokasi: 'Aula Gedung B', catatan: 'Bawa alat tulis.' });
    const mail = await prisma.notificationOutbox.findFirst({ where: { recipient: p.email, subject: { contains: 'Jadwal pembekalan DTECH berubah' } } });
    expect(mail.body).toContain('13:00');
    expect(mail.body).toContain('Aula Gedung B');
    const log = await prisma.auditLog.findFirst({ where: { entity: 'orientation_sessions', entityId: session.id, action: 'update' }, orderBy: { id: 'desc' } });
    expect(log).toMatchObject({ oldValue: { tanggal: addDays(T, 7), waktu: '08:30', lokasi: 'Ruang Training Gedung A' }, newValue: { tanggal: addDays(T, 9), waktu: '13:00', lokasi: 'Aula Gedung B' } });
  });

  it('menghapus sesi membatalkan undangan, memberi tahu peserta, dan peserta bisa diundang lagi', async () => {
    const ctx = await setup();
    const session = (await createSession(ctx)).body.data;
    const p = await makeParticipant(ctx);
    await invite(ctx, session.id, [p.id]);

    const removed = await api().delete(`/api/v1/orientations/${session.id}`).set(auth(ctx.hrd.token));
    expect(removed.status).toBe(200);
    expect(await prisma.orientationSession.count({ where: { id: session.id } })).toBe(0);
    expect(await prisma.notificationOutbox.count({ where: { recipient: p.email, subject: { contains: 'Pembekalan DTECH dibatalkan' } } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { entity: 'orientation_sessions', entityId: session.id, action: 'delete' } })).toBe(1);
    const next = (await createSession(ctx, { tanggal: addDays(T, 10) })).body.data;
    expect((await invite(ctx, next.id, [p.id])).status).toBe(200);
  });

  it('sesi yang kehadirannya sudah dicatat tidak bisa diubah atau dihapus', async () => {
    const ctx = await setup();
    const session = (await createSession(ctx)).body.data;
    const p = await makeParticipant(ctx);
    await invite(ctx, session.id, [p.id]);
    await attend(ctx, session.id, [{ participantId: p.id, kehadiran: 'tidak_hadir' }]);
    expect((await api().patch(`/api/v1/orientations/${session.id}`).set(auth(ctx.hrd.token)).send({ lokasi: 'Lain' })).status).toBe(409);
    expect((await api().delete(`/api/v1/orientations/${session.id}`).set(auth(ctx.hrd.token))).status).toBe(409);
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    expect((await api().delete(`/api/v1/orientations/${session.id}`).set(auth(divisi.token))).status).toBe(403);
  });

  it('hadir mendaftarkan akun DBIS, mencatat log, dan menaikkan status ke Siap Mulai', async () => {
    const ctx = await setup();
    const session = (await createSession(ctx)).body.data;
    const p = await makeParticipant(ctx);
    await invite(ctx, session.id, [p.id]);
    const res = await attend(ctx, session.id, [{ participantId: p.id, kehadiran: 'hadir' }]);
    expect(res.body.data.attendees[0]).toMatchObject({ kehadiran: 'hadir', participant: { status: 'siap_mulai', dbisStatus: 'aktif' } });
    const log = await prisma.dbisSyncLog.findFirst({ where: { entity: 'participants', entityId: p.id } });
    expect(log).toMatchObject({ status: 'sukses', direction: 'keluar', response: { status: 'aktif' } });
    expect(log.request).toMatchObject({ mode: 'mock', action: 'createOrUpdateAccount', email: p.email });
    expect(await prisma.notificationOutbox.count({ where: { recipient: p.email, subject: { startsWith: 'Anda siap mulai PKL' } } })).toBe(1);
    const audit = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: p.id, action: 'status' } });
    expect(audit).toMatchObject({ newValue: { status: 'siap_mulai' }, reason: 'Hadir pembekalan dan akun DBIS aktif (otomatis).' });
  });

  it('tidak hadir tidak menaikkan status dan peserta boleh diundang ke sesi lain', async () => {
    const ctx = await setup();
    const first = (await createSession(ctx)).body.data;
    const p = await makeParticipant(ctx);
    await invite(ctx, first.id, [p.id]);
    await attend(ctx, first.id, [{ participantId: p.id, kehadiran: 'tidak_hadir' }]);
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).status).toBe('data_lengkap');
    expect(await prisma.dbisSyncLog.count()).toBe(0);
    const second = (await createSession(ctx, { tanggal: addDays(T, 14) })).body.data;
    expect((await invite(ctx, second.id, [p.id])).status).toBe(200);
    expect((await attend(ctx, second.id, [{ participantId: 999999, kehadiran: 'hadir' }])).status).toBe(404);
  });

  it('notifikasi channel dbis dikirim lewat adapter dan tercatat', async () => {
    await enqueue(prisma, { channel: 'dbis', recipient: 'pic@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    expect(await processOutbox()).toEqual({ sent: 1, retried: 0, failed: 0 });
    const log = await prisma.dbisSyncLog.findFirst({ where: { entity: 'notification_outbox' } });
    expect(log).toMatchObject({ status: 'sukses', request: { action: 'sendNotification', email: 'pic@uji.test' } });
  });

  it('status kebutuhan sampai ke PIC hanya lewat notifikasi aplikasi, tanpa email dan DBIS', async () => {
    const division = await prisma.division.create({ data: { name: 'Produksi' } });
    const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
    const divisi = await loginAs('divisi', { divisionId: division.id });
    const hrd = await loginAs('hrd');
    const { body } = await api().post('/api/v1/requests').set(auth(divisi.token)).send({
      jumlah: 1, jenis: 'rutin', periodeMulai: addDays(T, 30), periodeSelesai: addDays(T, 90), alasan: 'x', tugas: 'Membantu operator.', kompetensi: 'Membaca gambar kerja.', majorIds: [major.id],
    });
    await api().post(`/api/v1/requests/${body.data.id}/submit`).set(auth(divisi.token));
    await api().post(`/api/v1/requests/${body.data.id}/review`).set(auth(hrd.token)).send({ keputusan: 'disetujui' });
    const rows = await prisma.notificationOutbox.findMany({ where: { recipient: divisi.user.email } });
    expect(rows).toEqual([]);
    expect((await inboxOf(divisi.user.id, 'status-kebutuhan')).map((n) => n.judul)).toEqual([expect.stringMatching(/^Kebutuhan PKL REQ-\d{4}-\d{4} disetujui$/)]);
  });
});

describe('DBIS mode manual', () => {
  it('hadir tidak langsung mengaktifkan; ekspor CSV lalu impor status menaikkan ke Siap Mulai', async () => {
    env.dbis.mode = 'manual';
    const ctx = await setup();
    const session = (await createSession(ctx)).body.data;
    const p = await makeParticipant(ctx);
    const other = await makeParticipant(ctx);
    await invite(ctx, session.id, [p.id]);
    await attend(ctx, session.id, [{ participantId: p.id, kehadiran: 'hadir' }]);
    expect(await prisma.participant.findUnique({ where: { id: p.id } })).toMatchObject({ status: 'data_lengkap', dbisStatus: 'belum' });
    expect((await prisma.dbisSyncLog.findFirst()).response).toEqual({ status: 'menunggu_manual' });
    expect((await api().get('/api/v1/dbis/status').set(auth(ctx.hrd.token))).body.data).toEqual({ mode: 'manual', supportsNotifications: false });

    const exported = await api().get('/api/v1/dbis/export').set(auth(ctx.hrd.token));
    expect(exported.headers['content-type']).toMatch(/text\/csv/);
    const rows = parseCsv(exported.text);
    expect(rows.map((r) => r.email).sort()).toEqual([p.email, other.email].sort());
    expect(Object.keys(rows[0])).toEqual(['kode_peserta', 'nama', 'email', 'sekolah', 'divisi', 'workshop', 'tanggal_masuk', 'tanggal_selesai', 'status']);

    const csv = `email,status\n${p.email.toUpperCase()},aktif\ntidak.ada@uji.test,aktif\n${other.email},sudah\n`;
    const imported = await api().post('/api/v1/dbis/import').set(auth(ctx.hrd.token)).attach('file', Buffer.from(csv), 'aktivasi.csv');
    expect(imported.body.data).toEqual({
      diperbarui: 1,
      tidakDitemukan: [{ baris: 3, email: 'tidak.ada@uji.test' }],
      tidakValid: [{ baris: 4, email: other.email, alasan: 'Status harus aktif atau belum.' }],
    });
    expect(await prisma.participant.findUnique({ where: { id: p.id } })).toMatchObject({ status: 'siap_mulai', dbisStatus: 'aktif' });
    expect(await prisma.dbisSyncLog.count({ where: { direction: { in: ['ekspor', 'impor'] } } })).toBe(2);
    expect((await api().post('/api/v1/dbis/import').set(auth(ctx.hrd.token)).attach('file', Buffer.from('a,b\n1,2'), 'data.txt')).status).toBe(400);
    expect((await api().post('/api/v1/dbis/import').set(auth(ctx.hrd.token)).attach('file', Buffer.from('nama,x\n1,2'), 'x.csv')).status).toBe(400);
  });

  it('HRD mengubah status DBIS manual; Siap Mulai hanya bila sudah hadir', async () => {
    env.dbis.mode = 'manual';
    const ctx = await setup();
    const session = (await createSession(ctx)).body.data;
    const p = await makeParticipant(ctx);
    const set = (status) => api().patch(`/api/v1/participants/${p.id}/dbis-activation`).set(auth(ctx.hrd.token)).send({ status });
    expect((await set('aktif')).body.data).toMatchObject({ dbisStatus: 'aktif', status: 'data_lengkap' });
    await invite(ctx, session.id, [p.id]);
    await attend(ctx, session.id, [{ participantId: p.id, kehadiran: 'hadir' }]);
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).status).toBe('siap_mulai');
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    expect((await api().patch(`/api/v1/participants/${p.id}/dbis-activation`).set(auth(divisi.token)).send({ status: 'belum' })).status).toBe(403);
  });

  it('notifikasi DBIS gagal dengan alasan jelas di mode manual', async () => {
    env.dbis.mode = 'manual';
    await enqueue(prisma, { channel: 'dbis', recipient: 'pic@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    await processOutbox();
    expect((await prisma.notificationOutbox.findFirst()).lastError).toBe('DBIS mode manual tidak mengirim notifikasi otomatis.');
    expect((await prisma.dbisSyncLog.findFirst()).status).toBe('gagal');
  });
});

describe('CSV', () => {
  it('membaca kutip, titik koma, dan BOM; ekspor menetralkan rumus', () => {
    expect(parseCsv('﻿Email;Status\r\n"a@b.test";aktif\r\n"koma, ""kutip""",x\r\n')).toEqual([
      { email: 'a@b.test', status: 'aktif' }, { email: 'koma, "kutip"', status: 'x' },
    ]);
    expect(toCsv(['nama'], [{ nama: '=HYPERLINK("x")' }, { nama: 'Budi, S' }])).toBe('nama\r\n"\'=HYPERLINK(""x"")"\r\n"Budi, S"');
  });
});

// Peserta menandatangani surat pernyataan di sistem saat pembekalan (permintaan klien 2026-11-20).
describe('tanda tangan surat pernyataan di pembekalan', () => {
  it('surat dibaca dulu, hanya peserta hadir yang bisa menandatangani, dan hasilnya masuk ke dokumen peserta', async () => {
    const ctx = await setup();
    const p = await makeParticipant(ctx);
    await prisma.participant.update({ where: { id: p.id }, data: { namaOrangTua: 'Siti Aminah', pekerjaanOrangTua: 'Guru', butuhUangSaku: true } });
    const session = (await createSession(ctx)).body.data;
    await invite(ctx, session.id, [p.id]);
    const url = `/api/v1/orientations/${session.id}/peserta/${p.id}/surat-pernyataan`;

    const content = await api().get(url).set(auth(ctx.hrd.token));
    expect(content.status).toBe(200);
    expect(content.body.data).toEqual({ nama: p.nama, tanggal: expect.any(String), kehadiran: 'diundang', suratPernyataan: null });
    // PDF surat yang dibaca di modal: bertanggal, belum bertanda tangan.
    const pdf = await api().get(`${url}.pdf`).set(auth(ctx.hrd.token)).buffer(true)
      .parse((res, cb) => { const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');

    // Belum hadir: belum bisa ditandatangani. Tanda tangan harus PNG.
    const early = await api().post(url).set(auth(ctx.hrd.token)).send({ tandaTangan: TTD });
    expect(early.status).toBe(409);
    await attend(ctx, session.id, [{ participantId: p.id, kehadiran: 'hadir' }]);
    expect((await api().post(url).set(auth(ctx.hrd.token)).send({})).status).toBe(400);
    const notPng = await api().post(url).set(auth(ctx.hrd.token)).send({ tandaTangan: `data:image/png;base64,${Buffer.from('bukan gambar').toString('base64')}` });
    expect(notPng.body.error.details[0]).toEqual({ field: 'tandaTangan', message: 'Gambar tanda tangan tidak bisa dibaca. Hapus lalu tanda tangani lagi.' });
    // PNG dengan isi rusak dulu menghentikan proses backend (2026-12-28).
    const broken = await api().post(url).set(auth(ctx.hrd.token)).send({ tandaTangan: BROKEN_TTD });
    expect(broken.status).toBe(400);
    expect(broken.body.error.details[0].field).toBe('tandaTangan');
    expect(await prisma.participantDocument.count({ where: { participantId: p.id, type: 'surat_pernyataan' } })).toBe(0);

    const signed = await api().post(url).set(auth(ctx.hrd.token)).send({ tandaTangan: TTD });
    expect(signed.status).toBe(200);
    expect(signed.body.data.attendees[0].participant.documents).toEqual([{ status: 'terverifikasi', fileId: expect.any(Number) }]);
    const doc = await prisma.participantDocument.findFirst({ where: { participantId: p.id, type: 'surat_pernyataan' }, include: { file: true } });
    expect(doc).toMatchObject({ status: 'terverifikasi', verifiedBy: ctx.hrd.user.id });
    expect(doc.file).toMatchObject({ mime: 'application/pdf', category: 'dokumen_peserta' });
    expect(await prisma.auditLog.count({ where: { action: 'tanda_tangan_pembekalan' } })).toBe(1);
    const file = await api().get(`/api/v1/files/${doc.fileId}`).set(auth(ctx.hrd.token)).buffer(true);
    expect(file.status).toBe(200);

    // Tanda tangan ulang mengganti surat lama.
    await api().post(url).set(auth(ctx.hrd.token)).send({ tandaTangan: TTD });
    const again = await prisma.participantDocument.findFirst({ where: { participantId: p.id, type: 'surat_pernyataan' } });
    expect(again.fileId).not.toBe(doc.fileId);

    // Peserta yang tidak diundang ke sesi ini ditolak.
    const other = await makeParticipant(ctx);
    expect((await api().get(`/api/v1/orientations/${session.id}/peserta/${other.id}/surat-pernyataan`).set(auth(ctx.hrd.token))).status).toBe(404);
    expect((await api().get(`/api/v1/orientations/${session.id}/peserta/${other.id}/surat-pernyataan.pdf`).set(auth(ctx.hrd.token))).status).toBe(404);
  });
});
