import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { encrypt } from '../src/utils/crypto.js';
import { TTD, api, auth, createSchool, inboxOf, loginAs, resetDb } from './helpers.js';

// Peserta hasil impor spreadsheet PKL (scripts/impor-sheet-pkl.js) tidak punya pengajuan, kuota, jurusan,
// NISN, maupun email. Alur sesudah masuk tetap harus jalan tanpa galat dan tanpa mengirim ke alamat kosong.
const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const school = await createSchool({ name: 'SMK Impor' });
  const imported = (data) => prisma.participant.create({
    data: {
      nama: 'Budi Impor', schoolId: school.id, divisionId: division.id, phone: '081200000000', importedAt: new Date(),
      namaKtp: 'BUDI IMPOR SANTOSO', nik: encrypt('3201010101010001'), statusBpjs: 'Sudah terdaftar', suratPernyataan: true, pic: 'Pak Joko',
      ...data,
    },
  });
  const divisi = await loginAs('divisi', { divisionId: division.id });
  const hrd = await loginAs('hrd');
  return { division, imported, divisi, hrd };
}
const outboxTo = (recipient) => prisma.notificationOutbox.count({ where: { recipient } });

describe('peserta hasil impor spreadsheet', () => {
  it('HRD melihat NIK terbuka dan kolom impor; Divisi hanya data kerja dengan PIC', async () => {
    const ctx = await setup();
    const p = await ctx.imported({ kodePeserta: 'PKL-2099-0001', tanggalMasuk: d(addDays(T, -10)), tanggalSelesai: d(addDays(T, 60)), status: 'aktif' });
    const hrd = await api().get(`/api/v1/participants/${p.id}`).set(auth(ctx.hrd.token));
    expect(hrd.status).toBe(200);
    expect(hrd.body.data).toMatchObject({
      nik: '3201010101010001', namaKtp: 'BUDI IMPOR SANTOSO', statusBpjs: 'Sudah terdaftar', suratPernyataan: true, pic: 'Pak Joko',
      major: null, applicant: null, email: null, nisnNim: null,
    });
    expect(hrd.body.data.importedAt).toBeTruthy();
    const divisi = await api().get(`/api/v1/participants/${p.id}`).set(auth(ctx.divisi.token));
    expect(divisi.body.data.pic).toBe('Pak Joko');
    expect(divisi.body.data).not.toHaveProperty('nik');
    expect(divisi.body.data).not.toHaveProperty('namaKtp');
    const list = await api().get('/api/v1/participants').set(auth(ctx.hrd.token));
    expect(list.status).toBe(200);
    expect(JSON.stringify(list.body.data)).not.toContain('3201010101010001');
  });

  it('surat keterangan PKL dibuat, disetujui, dan dikirim tanpa alamat email kosong di outbox', async () => {
    const ctx = await setup();
    const p = await ctx.imported({ kodePeserta: 'PKL-2099-0002', tanggalMasuk: d(addDays(T, -90)), tanggalSelesai: d(addDays(T, -1)), status: 'selesai' });
    const gen = await api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'keterangan_pkl', participantId: p.id });
    expect(gen.status).toBe(201);
    const id = gen.body.data.id;
    expect((await api().post(`/api/v1/letters/${id}/approve`).set(auth(ctx.hrd.token))).status).toBe(200);
    const send = () => api().post(`/api/v1/letters/${id}/send`).set(auth(ctx.hrd.token));
    // Sekolah hasil impor belum punya email kontak: surat tertahan dengan pesan yang jelas, bukan galat.
    expect((await send()).body.error.code).toBe('NO_RECIPIENT');
    await prisma.school.update({ where: { id: p.schoolId }, data: { contactEmail: 'tu@smkimpor.test' } });
    expect((await send()).status).toBe(200);
    expect(await outboxTo('')).toBe(0);
    expect(await prisma.letterDelivery.count({ where: { letterId: id, recipient: '' } })).toBe(0);
  });

  it('penilaian diverifikasi dan sertifikat terbit walau peserta tidak punya email', async () => {
    const ctx = await setup();
    const p = await ctx.imported({ kodePeserta: 'PKL-2099-0003', tanggalMasuk: d(addDays(T, -180)), tanggalSelesai: d(addDays(T, -1)), status: 'selesai' });
    const kompetensi = ['Keterampilan teknis', 'Ketelitian dan mutu kerja', 'Inisiatif', 'Keselamatan kerja (K3)'];
    const kepribadian = ['Disiplin', 'Tanggung Jawab', 'Komunikasi', 'Etos Kerja', 'Antusias Belajar'];
    const aspek = [...kompetensi.map((nama) => ({ nama, nilai: 85 })), ...kepribadian.map((nama) => ({ nama, kelompok: 'kepribadian', nilai: 85 }))];
    const saved = await api().put(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token)).send({ aspek, catatan: 'Baik.', tandaTangan: TTD });
    expect(saved.status).toBe(200);
    const verified = await api().post(`/api/v1/evaluations/${p.id}/verify`).set(auth(ctx.hrd.token));
    expect(verified.status).toBe(200);
    expect(verified.body.data.evaluation.certificateNumber).toMatch(/^13\.\d{4}\/DTECH\//);
    expect(await outboxTo('')).toBe(0);
  });

  it('perpanjangan diajukan Divisi dan disetujui HRD tanpa kuota pengajuan', async () => {
    const ctx = await setup();
    const p = await ctx.imported({ kodePeserta: 'PKL-2099-0004', tanggalMasuk: d(addDays(T, -30)), tanggalSelesai: d(addDays(T, 10)), status: 'aktif' });
    const created = await api().post('/api/v1/extension-requests').set(auth(ctx.divisi.token)).send({ participantId: p.id, alasan: 'Proyek belum selesai.', tanggalSelesaiBaru: addDays(T, 40) });
    expect(created.status).toBe(201);
    await prisma.school.update({ where: { id: p.schoolId }, data: { contactEmail: 'tu@smkimpor.test' } });
    const approved = await api().post(`/api/v1/extension-requests/${created.body.data.id}/approve`).set(auth(ctx.hrd.token));
    expect(approved.status).toBe(200);
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).tanggalSelesai.toISOString().slice(0, 10)).toBe(addDays(T, 40));
  });

  it('HRD mengajukan perpanjangan untuk peserta tanpa kuota, Divisi diberi tahu di aplikasi; sekolah tanpa email menahan surat, bukan persetujuan', async () => {
    const ctx = await setup();
    const p = await ctx.imported({ kodePeserta: 'PKL-2099-0006', tanggalMasuk: d(addDays(T, -30)), tanggalSelesai: d(addDays(T, 10)), status: 'aktif' });
    const created = await api().post('/api/v1/extension-requests').set(auth(ctx.hrd.token)).send({ participantId: p.id, alasan: 'Sekolah meminta tambahan waktu.', tanggalSelesaiBaru: addDays(T, 40) });
    expect(created.status).toBe(201);
    // Peserta impor tidak punya PIC kuota: akun Divisi di divisinya yang diberi tahu.
    expect(await prisma.notificationOutbox.count({ where: { subject: { startsWith: 'Perpanjangan PKL menunggu persetujuan' } } })).toBe(0);
    expect(await inboxOf(ctx.divisi.user.id, 'perpanjangan-menunggu')).toHaveLength(1);

    const id = created.body.data.id;
    expect((await api().post(`/api/v1/extension-requests/${id}/approve`).set(auth(ctx.divisi.token))).status).toBe(200);
    const approved = await api().post(`/api/v1/extension-requests/${id}/approve`).set(auth(ctx.hrd.token));
    expect(approved.status).toBe(200);
    expect(approved.body.data).toMatchObject({ status: 'disetujui', suratTertunda: true });
    expect(approved.body.message).toMatch(/belum terkirim karena sekolah belum punya email kontak/);
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).tanggalSelesai.toISOString().slice(0, 10)).toBe(addDays(T, 40));
    const letter = await prisma.letter.findFirst({ where: { type: 'perpanjangan', participantId: p.id }, include: { deliveries: true } });
    expect(letter).toMatchObject({ status: 'disetujui', deliveries: [] });

    // Instansi belum melihat surat yang belum dikirim; setelah email sekolah diisi dan HRD mengirim, surat tampil dan bisa dibuka.
    const pemohon = await loginAs('pemohon', { schoolId: p.schoolId });
    const activity = () => api().get(`/api/v1/my/students/${p.id}/activity`).set(auth(pemohon.token));
    expect((await activity()).body.data.surat).toEqual([]);
    expect((await api().get(`/api/v1/files/${letter.fileId}`).set(auth(pemohon.token))).status).toBe(403);

    await prisma.school.update({ where: { id: p.schoolId }, data: { contactEmail: 'tu@smkimpor.test' } });
    expect((await api().post(`/api/v1/letters/${letter.id}/send`).set(auth(ctx.hrd.token))).status).toBe(200);
    expect((await activity()).body.data.surat).toEqual([{ id: letter.id, type: 'perpanjangan', nomor: letter.nomor, tanggal: T, file: { id: letter.fileId, originalName: expect.any(String) } }]);
    expect((await api().get(`/api/v1/files/${letter.fileId}`).set(auth(pemohon.token))).status).toBe(200);
    // Instansi lain tidak bisa membuka surat itu.
    const other = await createSchool({ name: 'SMK Lain' });
    const lain = await loginAs('pemohon', { schoolId: other.id });
    expect((await api().get(`/api/v1/files/${letter.fileId}`).set(auth(lain.token))).status).toBe(403);
  });

  it('Master Data periode PKL Berjalan memuat peserta impor dengan jurusan kosong', async () => {
    const ctx = await setup();
    await ctx.imported({ kodePeserta: 'PKL-2099-0005', tanggalMasuk: d(addDays(T, -5)), tanggalSelesai: d(addDays(T, 30)), status: 'aktif' });
    const year = T.slice(0, 4);
    const json = await api().get(`/api/v1/participants?periode=${year}`).set(auth(ctx.hrd.token));
    expect(json.status).toBe(200);
    expect(json.body.data.map((r) => r.nama)).toContain('Budi Impor');
    const xlsx = await api().get(`/api/v1/participants/export?periode=${year}`).set(auth(ctx.hrd.token));
    expect(xlsx.status).toBe(200);
  });
});

// Minta lengkapi data (2026-11-13): tautan form data diri untuk peserta yang PKL-nya sudah berjalan.
describe('minta lengkapi data diri peserta impor', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const whatsappBefore = { ...env.whatsapp };
  afterEach(() => Object.assign(env.whatsapp, whatsappBefore));
  const running = { tanggalMasuk: d(addDays(T, -10)), tanggalSelesai: d(addDays(T, 60)), status: 'aktif' };
  const request = (ctx, id) => api().post(`/api/v1/participants/${id}/data-link`).set(auth(ctx.hrd.token));

  it('peserta yang hanya punya nomor HP menerima tautan lewat WhatsApp, dengan daftar isian yang masih kosong', async () => {
    Object.assign(env.whatsapp, { baseUrl: 'http://gowa.test' });
    const ctx = await setup();
    const p = await ctx.imported({ kodePeserta: 'PKL-2099-0001', phone: '81200000000', ...running });
    const res = await request(ctx, p.id);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Tautan data diri dikirim ke WhatsApp peserta.');
    expect(res.body.data).toMatchObject({ email: null, whatsapp: '6281200000000', url: expect.stringContaining('/data-diri/') });
    const rows = await prisma.notificationOutbox.findMany();
    expect(rows.map((r) => [r.channel, r.recipient])).toEqual([['whatsapp', '6281200000000']]);
    expect(rows[0].body).toContain('Yang masih kosong: NISN/NIM, tempat lahir, tanggal lahir, alamat');
    expect(await prisma.auditLog.count({ where: { entityId: p.id, action: 'minta_data_diri' } })).toBe(1);
  });

  it('peserta tanpa email dan nomor HP: tidak ada pesan, HRD menerima tautan untuk disalin; PKL yang berakhir ditolak', async () => {
    const ctx = await setup();
    const p = await ctx.imported({ kodePeserta: 'PKL-2099-0002', phone: null, ...running });
    const res = await request(ctx, p.id);
    expect(res.body.message).toBe('Peserta belum punya email atau nomor HP. Salin tautannya lalu teruskan sendiri.');
    expect(res.body.data).toMatchObject({ email: null, whatsapp: null });
    expect(await prisma.notificationOutbox.count()).toBe(0);
    const done = await ctx.imported({ kodePeserta: 'PKL-2099-0003', ...running, status: 'selesai' });
    expect((await request(ctx, done.id)).status).toBe(409);
  });

  it('form pembaruan: isian lama tampil (NIK tersamar), NIK dan NISN bisa dilengkapi, status tetap Aktif', async () => {
    const ctx = await setup();
    const p = await ctx.imported({ kodePeserta: 'PKL-2099-0004', ...running });
    const token = (await request(ctx, p.id)).body.data.url.split('/data-diri/')[1];
    const form = await api().get(`/api/v1/public/participant-form/${token}`);
    expect(form.body.data).toMatchObject({ mode: 'pembaruan', nisnNim: null, data: { nikTersimpan: '•••• 0001', phone: '081200000000' } });
    let req = api().post(`/api/v1/public/participant-form/${token}`);
    const fields = {
      tempatLahir: 'Magelang', tanggalLahir: '2008-05-01', alamat: 'Jl. Kenanga 3, Magelang', phone: '081200000000', phoneWali: '081211112222',
      bankName: 'Bank Rakyat Indonesia (BRI)', noRekening: '123456789012', namaPemilikRekening: 'Budi Impor Santoso', hubunganPemilik: 'sendiri', persetujuanWali: 'true',
      namaOrangTua: 'Joko Santoso', pekerjaanOrangTua: 'Petani', butuhUangSaku: 'tidak', alasanUangSaku: '', nik: '', nisnNim: '0081234567',
    };
    for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
    for (const type of ['kartu_pelajar', 'kk']) req = req.attach(type, png, `${type}.png`);
    expect((await req).status).toBe(200);
    const saved = await api().get(`/api/v1/participants/${p.id}`).set(auth(ctx.hrd.token));
    expect(saved.body.data).toMatchObject({ status: 'aktif', nisnNim: '0081234567', nik: '3201010101010001', alamat: 'Jl. Kenanga 3, Magelang' });
    // Surat pernyataan kertas sudah tercatat di sheet, jadi tautan langsung terpakai.
    expect((await api().get(`/api/v1/public/participant-form/${token}`)).status).toBe(404);
  });
});
