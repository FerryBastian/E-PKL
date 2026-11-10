import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { encrypt } from '../src/utils/crypto.js';
import { api, auth, createSchool, loginAs, resetDb } from './helpers.js';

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
    const saved = await api().put(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token)).send({ aspek, catatan: 'Baik.' });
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

  it('HRD mengajukan perpanjangan: Divisi diberi tahu walau tanpa kuota; sekolah tanpa email menahan surat, bukan persetujuan', async () => {
    const ctx = await setup();
    const p = await ctx.imported({ kodePeserta: 'PKL-2099-0006', tanggalMasuk: d(addDays(T, -30)), tanggalSelesai: d(addDays(T, 10)), status: 'aktif' });
    const created = await api().post('/api/v1/extension-requests').set(auth(ctx.hrd.token)).send({ participantId: p.id, alasan: 'Sekolah meminta tambahan waktu.', tanggalSelesaiBaru: addDays(T, 40) });
    expect(created.status).toBe(201);
    // Peserta impor tidak punya PIC kuota: akun Divisi di divisinya yang diberi tahu.
    const mail = await prisma.notificationOutbox.findFirst({ where: { recipient: ctx.divisi.user.email, subject: { startsWith: 'Perpanjangan PKL menunggu persetujuan' } } });
    expect(mail).toBeTruthy();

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

  it('laporan PKL berjalan memuat peserta impor dengan jurusan kosong', async () => {
    const ctx = await setup();
    await ctx.imported({ kodePeserta: 'PKL-2099-0005', tanggalMasuk: d(addDays(T, -5)), tanggalSelesai: d(addDays(T, 30)), status: 'aktif' });
    const year = T.slice(0, 4);
    const json = await api().get(`/api/v1/reports/pkl-berjalan?year=${year}`).set(auth(ctx.hrd.token));
    expect(json.status).toBe(200);
    expect(json.body.data.map((r) => r.nama)).toContain('Budi Impor');
    const xlsx = await api().get(`/api/v1/reports/pkl-berjalan?year=${year}&format=xlsx`).set(auth(ctx.hrd.token));
    expect(xlsx.status).toBe(200);
  });
});
