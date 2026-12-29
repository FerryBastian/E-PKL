import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { sendEvaluationReminders } from '../src/modules/evaluations/evaluations.service.js';
import { longestUnit } from '../src/modules/evaluations/evaluator.js';
import { ASSET_DIR, certificateSigner } from '../src/modules/evaluations/certificate-signer.js';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { addDays, today } from '../src/utils/dates.js';
import { hashToken } from '../src/utils/tokens.js';
import { BROKEN_TTD, TTD, api, auth, createFile, createSchool, createUser, inboxOf, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

let seq = 0;
async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const other = await prisma.division.create({ data: { name: 'Maintenance' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool({ name: 'SMK Nilai' });
  const pic = await createUser('divisi', { divisionId: division.id, email: 'pic@uji.test' });
  const surat = await createFile('surat_pengajuan');
  const quota = await prisma.placementRequest.create({ data: { nomor: 'REQ-2099-9', divisionId: division.id, picUserId: pic.id, jumlah: 9, jenis: 'rutin', status: 'dibuka', alasan: 'x' } });
  async function participant({ masuk, selesai, status = 'aktif', divisionId = division.id, nama = 'Peserta' }) {
    seq += 1;
    const app = await prisma.application.create({
      data: {
        noRegistrasi: `REG-2099-${seq}`, requestId: quota.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
        students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama, majorId: major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, phone: '0812', status: 'diterima' }] },
      },
      include: { students: true },
    });
    return prisma.participant.create({
      data: {
        kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, applicationStudentId: app.students[0].id, requestId: quota.id, nama, schoolId: school.id, majorId: major.id,
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(masuk), tanggalSelesai: d(selesai), divisionId, status,
      },
    });
  }
  const divisi = await loginAs('divisi', { divisionId: division.id });
  const hrd = await loginAs('hrd');
  return { division, other, participant, divisi, hrd };
}
// Aspek bawaan: kompetensi umum (evaluation_aspects) dan unsur kepribadian (evaluation_personality), seperti dua tabel di
// daftar nilai sertifikat klien.
const ASPEK = ['Keterampilan teknis', 'Ketelitian dan mutu kerja', 'Inisiatif', 'Keselamatan kerja (K3)'];
const KEPRIBADIAN = ['Disiplin', 'Tanggung Jawab', 'Komunikasi', 'Etos Kerja', 'Antusias Belajar'];
const pribadi = (values) => KEPRIBADIAN.map((nama, i) => ({ nama, kelompok: 'kepribadian', nilai: values[i] }));
const nilai = (values, kepribadian = [80, 80, 80, 80, 80]) => ({
  aspek: [...ASPEK.map((nama, i) => ({ nama, nilai: values[i] })), ...pribadi(kepribadian)], catatan: 'Rajin.', tandaTangan: TTD,
});

describe('penilaian akhir dan sertifikat (workflow bagian 11)', () => {
  it('daftar hanya peserta yang sudah boleh dinilai, terbatas divisinya untuk Divisi', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Hampir Selesai', masuk: addDays(T, -170), selesai: addDays(T, 10) });
    await ctx.participant({ nama: 'Masih Lama', masuk: addDays(T, -10), selesai: addDays(T, 100) });
    await ctx.participant({ nama: 'Sudah Selesai', masuk: addDays(T, -200), selesai: addDays(T, -3), status: 'selesai' });
    await ctx.participant({ nama: 'Divisi Lain', masuk: addDays(T, -200), selesai: addDays(T, -3), status: 'selesai', divisionId: ctx.other.id });
    const mine = await api().get('/api/v1/evaluations?sort=nama').set(auth(ctx.divisi.token));
    expect(mine.body.data.map((p) => p.nama)).toEqual(['Hampir Selesai', 'Sudah Selesai']);
    expect(mine.body.meta.statusCounts).toEqual({ belum_dinilai: 2, menunggu_verifikasi: 0, perlu_perbaikan: 0, siap_diunduh: 0 });
    const all = await api().get('/api/v1/evaluations').set(auth(ctx.hrd.token));
    expect(all.body.meta.total).toBe(3);
  });

  it('Divisi menilai, HRD mengembalikan, Divisi memperbaiki, HRD memverifikasi, sertifikat bisa diunduh lewat tautan status', async () => {
    const ctx = await setup();
    const p = await ctx.participant({ nama: 'Andi', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai' });
    const url = `/api/v1/evaluations/${p.id}`;

    const partial = await api().put(url).set(auth(ctx.divisi.token)).send({ aspek: [{ nama: 'Kedisiplinan', nilai: 80 }] });
    expect(partial.status).toBe(400);
    expect((await api().put(url).set(auth(ctx.divisi.token)).send(nilai([80, 90, 85, 101]))).status).toBe(400);
    const saved = await api().put(url).set(auth(ctx.divisi.token)).send(nilai([80, 90, 85, 75]));
    expect(saved.status).toBe(200);
    // Nilai akhir = rata-rata dari rata-rata kompetensi (82,5) dan rata-rata kepribadian (80).
    expect(saved.body.data).toMatchObject({ statusPenilaian: 'menunggu_verifikasi', evaluation: { nilaiAkhir: 81, catatan: 'Rajin.' } });
    expect((await api().put(url).set(auth(ctx.hrd.token)).send(nilai([80, 80, 80, 80]))).status).toBe(403);

    const back = await api().post(`${url}/return`).set(auth(ctx.hrd.token)).send({ alasan: 'Nilai K3 belum sesuai catatan pembimbing.' });
    expect(back.body.data).toMatchObject({ statusPenilaian: 'perlu_perbaikan', evaluation: { reviewNote: 'Nilai K3 belum sesuai catatan pembimbing.' } });
    // PIC diberi tahu lewat notifikasi aplikasi (2026-11-19), bukan email.
    expect(await prisma.notificationOutbox.count({ where: { subject: { contains: 'perlu diperbaiki' } } })).toBe(0);
    const [note] = await inboxOf(ctx.divisi.user.id, 'nilai-perlu-perbaikan');
    expect(note).toMatchObject({ isi: expect.stringContaining('Nilai K3 belum sesuai'), tautan: url.replace('/api/v1/evaluations', '/penilaian') });
    expect((await api().post(`${url}/verify`).set(auth(ctx.hrd.token))).status).toBe(409);

    await api().put(url).set(auth(ctx.divisi.token)).send(nilai([80, 90, 85, 75], [70, 70, 70, 70, 70]));
    const verified = await api().post(`${url}/verify`).set(auth(ctx.hrd.token));
    expect(verified.status).toBe(200);
    expect(verified.body.data).toMatchObject({ statusPenilaian: 'siap_diunduh', evaluation: { nilaiAkhir: 76 } });
    expect(verified.body.data.evaluation.certificateNumber).toMatch(/^13\.0001\/DTECH\/[IVX]+\/\d{4}$/);
    expect((await api().put(url).set(auth(ctx.divisi.token)).send(nilai([90, 90, 90, 90]))).status).toBe(409);

    const mail = await prisma.notificationOutbox.findFirst({ where: { subject: { contains: 'Sertifikat PKL' }, recipient: p.email } });
    const token = mail.body.match(/\/status\/([\w-]+)/)[1];
    const status = await api().get(`/api/v1/public/status/${token}`);
    expect(status.body.data.sertifikat).toEqual({ nomor: verified.body.data.evaluation.certificateNumber });
    const pdf = await api().get(`/api/v1/public/status/${token}/certificate`).buffer(true).parse((res, cb) => { const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); });
    expect(pdf.status).toBe(200);
    expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(await prisma.secureToken.count({ where: { tokenHash: hashToken(token) } })).toBe(1);
  });

  it('sertifikat ditahan sampai PKL selesai; peserta yang belum masuk rentang tidak bisa dinilai', async () => {
    const ctx = await setup();
    const running = await ctx.participant({ masuk: addDays(T, -170), selesai: addDays(T, 5) });
    await api().put(`/api/v1/evaluations/${running.id}`).set(auth(ctx.divisi.token)).send(nilai([80, 80, 80, 80]));
    const early = await api().post(`/api/v1/evaluations/${running.id}/verify`).set(auth(ctx.hrd.token));
    expect(early.status).toBe(409);
    const far = await ctx.participant({ masuk: addDays(T, -10), selesai: addDays(T, 100) });
    expect((await api().put(`/api/v1/evaluations/${far.id}`).set(auth(ctx.divisi.token)).send(nilai([80, 80, 80, 80]))).status).toBe(409);
    // Hari terakhir PKL masih masa PKL; sertifikat baru bisa terbit besoknya.
    const lastDay = await ctx.participant({ masuk: addDays(T, -170), selesai: T });
    await api().put(`/api/v1/evaluations/${lastDay.id}`).set(auth(ctx.divisi.token)).send(nilai([80, 80, 80, 80]));
    const sameDay = await api().post(`/api/v1/evaluations/${lastDay.id}/verify`).set(auth(ctx.hrd.token));
    expect(sameDay.status).toBe(409);
    expect(sameDay.body.message).toContain('setelah masa PKL habis');
    expect(await prisma.participantEvaluation.count({ where: { status: 'siap_diunduh' } })).toBe(0);
  });

  it('HRD mempratinjau sertifikat selama PKL berjalan tanpa menerbitkan atau memakai nomor', async () => {
    const ctx = await setup();
    const running = await ctx.participant({ nama: 'Eka', masuk: addDays(T, -170), selesai: addDays(T, 5) });
    const url = `/api/v1/evaluations/${running.id}/certificate-preview`;
    const binary = (req) => req.buffer(true).parse((res, cb) => { const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); });
    expect((await api().get(url).set(auth(ctx.hrd.token))).status).toBe(409);

    await api().put(`/api/v1/evaluations/${running.id}`).set(auth(ctx.divisi.token)).send(nilai([80, 80, 80, 80]));
    const pdf = await binary(api().get(url).set(auth(ctx.hrd.token)));
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.headers['cache-control']).toBe('private, no-store');
    expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await api().get(url).set(auth(ctx.divisi.token))).status).toBe(403);

    // Pratinjau tidak mengubah status dan tidak menyimpan berkas; nomor pertama tetap untuk sertifikat yang benar-benar terbit.
    expect((await api().get(`/api/v1/evaluations/${running.id}`).set(auth(ctx.hrd.token))).body.data).toMatchObject({ statusPenilaian: 'menunggu_verifikasi', evaluation: { certificateNumber: null } });
    expect(await prisma.file.count({ where: { category: 'sertifikat' } })).toBe(0);
    const done = await ctx.participant({ nama: 'Fajar', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai' });
    await api().put(`/api/v1/evaluations/${done.id}`).set(auth(ctx.divisi.token)).send(nilai([80, 80, 80, 80]));
    expect((await binary(api().get(`/api/v1/evaluations/${done.id}/certificate-preview`).set(auth(ctx.hrd.token)))).status).toBe(200);
    const verified = await api().post(`/api/v1/evaluations/${done.id}/verify`).set(auth(ctx.hrd.token));
    expect(verified.body.data.evaluation.certificateNumber).toMatch(/^13\.0001\//);
    expect((await api().get(`/api/v1/evaluations/${done.id}/certificate-preview`).set(auth(ctx.hrd.token))).status).toBe(409);
  });

  it('penilaian dibuka 30 hari sebelum tanggal selesai, dan jaraknya ikut dikirim ke tampilan', async () => {
    const ctx = await setup();
    const soon = await ctx.participant({ nama: 'Sebulan Lagi', masuk: addDays(T, -150), selesai: addDays(T, 25) });
    await ctx.participant({ nama: 'Masih Jauh', masuk: addDays(T, -10), selesai: addDays(T, 40) });
    const list = await api().get('/api/v1/evaluations').set(auth(ctx.divisi.token));
    expect(list.body.data.map((p) => p.nama)).toEqual(['Sebulan Lagi']);
    expect(list.body.meta.hariSebelumSelesai).toBe(30);
    const detail = await api().get(`/api/v1/evaluations/${soon.id}`).set(auth(ctx.divisi.token));
    expect(detail.body.data).toMatchObject({ bisaDinilai: true, hariSebelumSelesai: 30 });
  });

  it('pengingat H-30 dan setelah tanggal selesai dikirim sekali ke PIC divisi', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Segera', masuk: addDays(T, -170), selesai: addDays(T, 10) });
    await ctx.participant({ nama: 'Lewat', masuk: addDays(T, -200), selesai: addDays(T, -2), status: 'selesai' });
    expect(await sendEvaluationReminders()).toEqual({ reminded: 2 });
    expect(await sendEvaluationReminders()).toEqual({ reminded: 0 });
    // Satu notifikasi aplikasi per PIC berisi kedua peserta (2026-11-19, bukan email). Satu penempatan hanya punya satu PIC
    // aktif (2026-11-14), jadi di sini satu.
    const notes = await prisma.inboxNotification.findMany({ where: { jenis: 'pengingat-penilaian' }, include: { user: { select: { email: true } } } });
    expect(notes.map((n) => n.user.email)).toEqual(['pic@uji.test']);
    expect(notes[0]).toMatchObject({ judul: '2 peserta perlu dinilai', tautan: '/penilaian?status=belum_dinilai' });
    expect(notes[0].isi).toContain('Segera');
    expect(notes[0].isi).toContain('Lewat');
    expect(await prisma.notificationOutbox.count({ where: { channel: 'email', recipient: 'pic@uji.test' } })).toBe(0);
  });

  it('per divisi untuk HRD: divisi dengan nilai menunggu verifikasi di atas, yang terlambat dinilai dihitung', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Telat', masuk: addDays(T, -200), selesai: addDays(T, -5), status: 'selesai', divisionId: ctx.other.id });
    const graded = await ctx.participant({ nama: 'Dinilai', masuk: addDays(T, -200), selesai: addDays(T, -2), status: 'selesai' });
    await ctx.participant({ nama: 'Hampir', masuk: addDays(T, -170), selesai: addDays(T, 10) });
    await api().put(`/api/v1/evaluations/${graded.id}`).set(auth(ctx.divisi.token)).send(nilai([80, 80, 80, 80]));

    const res = await api().get('/api/v1/evaluations/groups').set(auth(ctx.hrd.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { division: { id: ctx.division.id, name: 'Produksi' }, total: 2, statusCounts: { menunggu_verifikasi: 1, belum_dinilai: 1 }, terlambat: 0 },
      { division: { id: ctx.other.id, name: 'Maintenance' }, total: 1, statusCounts: { belum_dinilai: 1 }, terlambat: 1 },
    ]);
    expect(res.body.meta).toMatchObject({ total: 2, statusCounts: { belum_dinilai: 2, menunggu_verifikasi: 1, perlu_perbaikan: 0, siap_diunduh: 0 } });
    const waiting = await api().get('/api/v1/evaluations/groups?status=menunggu_verifikasi').set(auth(ctx.hrd.token));
    expect(waiting.body.data.map((g) => g.division.name)).toEqual(['Produksi']);
    expect((await api().get('/api/v1/evaluations/groups').set(auth(ctx.divisi.token))).status).toBe(403);
  });

  it('verifikasi massal menerbitkan sertifikat yang memenuhi syarat dan melaporkan yang belum', async () => {
    const ctx = await setup();
    const a = await ctx.participant({ nama: 'Andi', masuk: addDays(T, -200), selesai: addDays(T, -2), status: 'selesai' });
    const b = await ctx.participant({ nama: 'Budi', masuk: addDays(T, -200), selesai: addDays(T, -1), status: 'selesai' });
    const early = await ctx.participant({ nama: 'Cici', masuk: addDays(T, -170), selesai: addDays(T, 5) });
    const ungraded = await ctx.participant({ nama: 'Dodi', masuk: addDays(T, -200), selesai: addDays(T, -1), status: 'selesai' });
    for (const p of [a, b, early]) await api().put(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token)).send(nilai([80, 80, 80, 80]));

    const bulk = (body, token = ctx.hrd.token) => api().post('/api/v1/evaluations/bulk/verify').set(auth(token)).send(body);
    expect((await bulk({ participantIds: [] })).status).toBe(400);
    expect((await bulk({ participantIds: [a.id] }, ctx.divisi.token)).status).toBe(403);
    const res = await bulk({ participantIds: [a.id, b.id, early.id, ungraded.id] });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('2 nilai diverifikasi dan sertifikatnya diterbitkan, 2 gagal.');
    expect(res.body.data.berhasil).toEqual([a.id, b.id]);
    expect(res.body.data.gagal.map((g) => g.nama)).toEqual(['Cici', 'Dodi']);
    const certs = await prisma.participantEvaluation.findMany({ where: { participantId: { in: [a.id, b.id] } }, select: { status: true, certificateNumber: true } });
    expect(certs.every((c) => c.status === 'siap_diunduh' && c.certificateNumber)).toBe(true);
    expect(new Set(certs.map((c) => c.certificateNumber)).size).toBe(2);
  });
});

describe('aspek penilaian per divisi dan workshop, predikat (review klien butir 11)', () => {
  it('aspek mengikuti workshop, lalu divisi, lalu daftar umum; Divisi mengatur kompetensi divisinya sendiri', async () => {
    const ctx = await setup();
    const workshop = await prisma.workshop.create({ data: { divisionId: ctx.division.id, name: 'WS Perakitan' } });
    const p = await ctx.participant({ nama: 'Andi', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai' });
    await prisma.participant.update({ where: { id: p.id }, data: { workshopId: workshop.id } });
    const detail = async () => (await api().get(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token))).body.data;
    expect(await detail()).toMatchObject({ aspekPenilaian: ASPEK, sumberAspek: 'umum' });

    // Divisi hanya melihat divisinya sendiri beserta workshop-nya, kompetensi umum, dan unsur kepribadian.
    const settingsOf = async (token) => (await api().get('/api/v1/evaluations/aspects').set(auth(token))).body.data;
    const mine = await settingsOf(ctx.divisi.token);
    expect(mine.divisions).toEqual([{
      id: ctx.division.id, name: ctx.division.name, aspekPenilaian: [], aspekKepribadian: [], kompetensiKeahlian: null,
      workshops: [{ id: workshop.id, name: 'WS Perakitan', aspekPenilaian: [], aspekKepribadian: [], kompetensiKeahlian: null }],
    }]);
    expect(mine).toMatchObject({ umum: ASPEK, kepribadian: KEPRIBADIAN });
    expect((await settingsOf(ctx.hrd.token)).divisions.length).toBeGreaterThan(1);

    const divisi = ['Membaca gambar teknik', 'Merakit rangka', 'K3 di area produksi'];
    const save = (body, token = ctx.divisi.token, id = ctx.division.id) => api().put(`/api/v1/evaluations/aspects/${id}`).set(auth(token)).send(body);
    const { other } = ctx;
    expect((await save({ aspekPenilaian: divisi }, ctx.divisi.token, other.id)).status).toBe(404);
    expect((await save({ aspekPenilaian: ['Sama', 'sama'] })).status).toBe(400);
    const strangerWs = await prisma.workshop.create({ data: { divisionId: other.id, name: 'WS Lain' } });
    expect((await save({ aspekPenilaian: divisi, workshops: [{ id: strangerWs.id, aspekPenilaian: ['Apa saja'] }] })).body.error.details[0].field).toBe('workshops.0.id');
    const saved = await save({ aspekPenilaian: divisi, kompetensiKeahlian: 'Perakitan Rangka' });
    expect(saved.status).toBe(200);
    expect(saved.body.data).toMatchObject({ aspekPenilaian: divisi, kompetensiKeahlian: 'Perakitan Rangka' });
    expect(await detail()).toMatchObject({ aspekPenilaian: divisi, sumberAspek: 'divisi', kompetensiKeahlian: 'Perakitan Rangka' });
    const log = await prisma.auditLog.findFirst({ where: { entity: 'divisions', entityId: ctx.division.id, action: 'aspek_penilaian' } });
    expect(log).toMatchObject({ userId: ctx.divisi.user.id, oldValue: { aspekPenilaian: [] }, newValue: { aspekPenilaian: divisi } });

    const ws = ['Merakit rangka', 'Mengencangkan baut sesuai torsi'];
    expect((await save({ aspekPenilaian: divisi, workshops: [{ id: workshop.id, aspekPenilaian: ws }] }, ctx.hrd.token)).status).toBe(200);
    expect(await detail()).toMatchObject({ aspekPenilaian: ws, sumberAspek: 'workshop' });

    // Nilai harus untuk aspek yang berlaku, bukan daftar umum.
    const url = `/api/v1/evaluations/${p.id}`;
    expect((await api().put(url).set(auth(ctx.divisi.token)).send(nilai([80, 90, 85, 75]))).status).toBe(400);
    const scored = await api().put(url).set(auth(ctx.divisi.token)).send({ aspek: [...ws.map((nama, i) => ({ nama, nilai: [90, 84][i] })), ...pribadi([87, 87, 87, 87, 87])], catatan: 'Teliti.', tandaTangan: TTD });
    expect(scored.body.data).toMatchObject({ evaluation: { nilaiAkhir: 87 }, predikat: 'Baik' });

    // Daftar kosong kembali memakai daftar di atasnya.
    await save({ aspekPenilaian: divisi, workshops: [{ id: workshop.id, aspekPenilaian: [] }] });
    expect((await detail()).sumberAspek).toBe('divisi');
    await save({ aspekPenilaian: [] });
    expect((await detail()).sumberAspek).toBe('umum');
    // Isian kompetensi tidak lagi diterima lewat endpoint referensi.
    expect((await api().patch(`/api/v1/divisions/${ctx.division.id}`).set(auth(ctx.hrd.token)).send({ aspekPenilaian: divisi })).status).toBe(400);
  });

  // Daftar kompetensi klien 2026-11-16: beberapa divisi (mis. Welding) memakai unsur kepribadian lain.
  it('unsur kepribadian mengikuti workshop, lalu divisi, lalu daftar umum; tidak dikirim berarti tidak diubah', async () => {
    const ctx = await setup();
    const workshop = await prisma.workshop.create({ data: { divisionId: ctx.division.id, name: 'WS Las' } });
    const p = await ctx.participant({ nama: 'Citra', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai' });
    await prisma.participant.update({ where: { id: p.id }, data: { workshopId: workshop.id } });
    const detail = async () => (await api().get(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token))).body.data;
    const save = (body) => api().put(`/api/v1/evaluations/aspects/${ctx.division.id}`).set(auth(ctx.hrd.token)).send(body);
    expect((await detail()).aspekKepribadian).toEqual(KEPRIBADIAN);

    const lain = ['KEAKTIFAN', 'AWARENESS', 'KEPEDULIAN', 'KETELITIAN', 'KEJUJURAN'];
    expect((await save({ aspekPenilaian: ASPEK, aspekKepribadian: lain })).status).toBe(200);
    expect((await detail()).aspekKepribadian).toEqual(lain);
    // Klien yang tidak mengirim aspekKepribadian tidak menghapusnya.
    expect((await save({ aspekPenilaian: ASPEK, kompetensiKeahlian: 'Welder' })).status).toBe(200);
    expect((await detail()).aspekKepribadian).toEqual(lain);
    const log = await prisma.auditLog.findFirst({ where: { entity: 'divisions', action: 'aspek_penilaian' }, orderBy: { id: 'desc' } });
    expect(log.newValue.aspekKepribadian).toEqual(lain);

    // Nilai kepribadian harus untuk unsur yang berlaku; nama panjang sampai 100 huruf diterima.
    const panjang = 'KEMAMPUAN MEMAHAMI BAHAN BAKU KARET SERTA PENGARUHNYA DI PROSES PRODUKSI';
    await save({ aspekPenilaian: [panjang], workshops: [{ id: workshop.id, aspekPenilaian: [], aspekKepribadian: ['Kerapian'] }] });
    expect(await detail()).toMatchObject({ aspekPenilaian: [panjang], aspekKepribadian: ['Kerapian'] });
    const url = `/api/v1/evaluations/${p.id}`;
    expect((await api().put(url).set(auth(ctx.divisi.token)).send({ aspek: [{ nama: panjang, nilai: 80 }, ...pribadi([80, 80, 80, 80, 80])], tandaTangan: TTD })).status).toBe(400);
    const scored = await api().put(url).set(auth(ctx.divisi.token)).send({ aspek: [{ nama: panjang, nilai: 90 }, { nama: 'Kerapian', kelompok: 'kepribadian', nilai: 70 }], tandaTangan: TTD });
    expect(scored.status).toBe(200);
    expect(scored.body.data.evaluation.nilaiAkhir).toBe(80);

    // Daftar kosong kembali memakai daftar di atasnya; 101 huruf ditolak.
    await save({ aspekPenilaian: [], aspekKepribadian: [], workshops: [{ id: workshop.id, aspekPenilaian: [], aspekKepribadian: [] }] });
    expect((await detail()).aspekKepribadian).toEqual(KEPRIBADIAN);
    expect((await save({ aspekPenilaian: ['x'.repeat(101)] })).status).toBe(400);
  });

  it('predikat bawaan mengikuti daftar klien: A 90, B 80, C 70, D 60, E di bawahnya', async () => {
    const ctx = await setup();
    const p = await ctx.participant({ nama: 'Dewi', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai' });
    const scored = await api().put(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token)).send(nilai([60, 60, 60, 60], [60, 60, 60, 60, 60]));
    expect(scored.body.data.predikat).toBe('Kurang');
    const low = await api().put(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token)).send(nilai([59, 59, 59, 59], [59, 59, 59, 59, 59]));
    expect(low.body.data.predikat).toBe('Sangat Kurang');
  });

  it('predikat mengikuti pengaturan; sertifikat dan surat keterangan terbit dengan predikat dan kompetensi', async () => {
    const ctx = await setup();
    const admin = await loginAs('admin');
    const setPredicates = (value) => api().patch('/api/v1/settings/evaluation_predicates').set(auth(admin.token)).send({ value });
    expect((await setPredicates(['80 Baik'])).status).toBe(400);
    expect((await setPredicates(['90 A', '75 B', '0 C'])).status).toBe(400);
    expect((await setPredicates(['90 A Istimewa', '75 B Baik', '0 C Cukup'])).status).toBe(200);

    const p = await ctx.participant({ nama: 'Budi', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai' });
    const url = `/api/v1/evaluations/${p.id}`;
    const saved = await api().put(url).set(auth(ctx.divisi.token)).send(nilai([80, 80, 80, 80]));
    expect(saved.body.data.predikat).toBe('Baik');
    const verified = await api().post(`${url}/verify`).set(auth(ctx.hrd.token));
    expect(verified.body.data).toMatchObject({ statusPenilaian: 'siap_diunduh', predikat: 'Baik' });

    const letter = await api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'keterangan_pkl', participantId: p.id });
    expect(letter.status).toBe(201);
  });
});

describe('sertifikat mengikuti template klien (review butir 18 dan 19)', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const pdfOf = (req) => req.buffer(true).parse((res, cb) => { const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); });

  it('superadmin mengisi kode formulir dan mengunggah logo; HRD hanya membaca; penanda tangan sertifikat tidak bisa diisi', async () => {
    const admin = await loginAs('admin');
    const hrd = await loginAs('hrd');
    // Identitas dasar tidak diubah supaya test lain tetap melihat nama perusahaan bawaan.
    const { nama, namaSingkat, alamat, kota, penandaTangan, jabatanPenandaTangan } = (await api().get('/api/v1/companies/active').set(auth(admin.token))).body.data;
    // Penanda tangan sertifikat ditetapkan di kode sejak 2026-11-20; isian lamanya diabaikan dan tidak dikembalikan.
    const body = { nama, namaSingkat, alamat, kota, penandaTangan, jabatanPenandaTangan, penandaTanganSertifikat: 'Penanda Lain', kodeFormulirSertifikat: 'HRD-FRM-SKM-37-2025' };
    const saved = (await api().patch('/api/v1/companies/active').set(auth(admin.token)).send(body)).body.data;
    expect(saved).toMatchObject({ kodeFormulirSertifikat: 'HRD-FRM-SKM-37-2025' });
    expect(saved.penandaTanganSertifikat).toBeUndefined();

    const upload = (jenis, token, buffer = png, name = 'logo.png') => api().put(`/api/v1/companies/active/images/${jenis}`).set(auth(token)).attach('file', buffer, name);
    expect((await upload('logo', hrd.token)).status).toBe(403);
    // Cap dan tanda tangan sertifikat bukan unggahan lagi.
    for (const jenis of ['stempel', 'cap', 'tanda_tangan']) expect((await upload(jenis, admin.token)).status).toBe(400);
    const logo = await upload('logo', admin.token);
    expect(logo.status).toBe(200);
    expect((await api().get(`/api/v1/files/${logo.body.data.logoFileId}`).set(auth(hrd.token))).status).toBe(200);
    expect((await api().delete('/api/v1/companies/active/images/logo').set(auth(admin.token))).body.data.logoFileId).toBeNull();
    // Kop surat gambar (review klien butir 9); dihapus lagi karena identitas perusahaan tidak di-reset antar-test.
    expect((await upload('kop', admin.token, png, 'kop.png')).body.data.kopFileId).toEqual(expect.any(Number));
    expect((await api().delete('/api/v1/companies/active/images/kop').set(auth(admin.token))).body.data.kopFileId).toBeNull();
  });

  it('sertifikat dua halaman: depan dan daftar nilai (kompetensi dan kepribadian)', async () => {
    const ctx = await setup();
    await api().put(`/api/v1/evaluations/aspects/${ctx.division.id}`).set(auth(ctx.hrd.token)).send({ aspekPenilaian: [], kompetensiKeahlian: 'CNC Operator' });
    const p = await ctx.participant({ nama: 'Citra', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai' });
    const detail = (await api().get(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token))).body.data;
    expect(detail).toMatchObject({ kompetensiKeahlian: 'CNC Operator', aspekKepribadian: KEPRIBADIAN });
    // Unsur kepribadian wajib ikut dinilai.
    const tanpaKepribadian = { aspek: ASPEK.map((nama) => ({ nama, nilai: 90 })), tandaTangan: TTD };
    expect((await api().put(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token)).send(tanpaKepribadian)).status).toBe(400);
    await api().put(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token)).send(nilai([90, 90, 90, 88], [89, 89, 89, 89, 90]));
    const verified = await api().post(`/api/v1/evaluations/${p.id}/verify`).set(auth(ctx.hrd.token));
    expect(verified.body.data).toMatchObject({ evaluation: { nilaiAkhir: 89 }, predikat: 'Baik' });
    const file = await pdfOf(api().get(`/api/v1/files/${verified.body.data.evaluation.certificateFile.id}`).set(auth(ctx.hrd.token)));
    expect(file.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(file.body.toString('latin1').match(/\/Type \/Page\b/g)).toHaveLength(2);
  });

  it('HRD mengoreksi nama, jumlah, urutan, dan nilai kompetensi serta kompetensi keahlian sebelum terbit', async () => {
    const ctx = await setup();
    await api().put(`/api/v1/evaluations/aspects/${ctx.division.id}`).set(auth(ctx.hrd.token)).send({ aspekPenilaian: [], kompetensiKeahlian: 'CNC Operator' });
    const p = await ctx.participant({ nama: 'Dewi', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai' });
    const url = `/api/v1/evaluations/${p.id}`;
    const correct = (body, token = ctx.hrd.token) => api().put(`${url}/correction`).set(auth(token)).send(body);
    const kompetensi = (list) => list.map(([nama, n]) => ({ nama, kelompok: 'kompetensi', nilai: n }));
    expect((await correct({ aspek: kompetensi([['Apa saja', 80]]) })).status).toBe(409);
    const submitted = await api().put(url).set(auth(ctx.divisi.token)).send(nilai([90, 90, 90, 88], [80, 80, 80, 80, 80]));
    // Kompetensi keahlian disalin bersama nilai, jadi pengaturan yang berubah sesudahnya tidak ikut ke sertifikat.
    expect(submitted.body.data.evaluation).toMatchObject({ kompetensiKeahlian: 'CNC Operator', correctedBy: null });
    await api().put(`/api/v1/evaluations/aspects/${ctx.division.id}`).set(auth(ctx.hrd.token)).send({ aspekPenilaian: [], kompetensiKeahlian: 'Lain' });

    const baru = [['Mengoperasikan CNC Milling', 95], ['Ketelitian dan mutu kerja', 90], ['Membaca gambar teknik', 86]];
    expect((await correct({ aspek: [...kompetensi(baru), ...pribadi([80, 80, 80, 80, 80])] }, ctx.divisi.token)).status).toBe(403);
    expect((await correct({ aspek: pribadi([80, 80, 80, 80, 80]) })).body.error.details[0].message).toBe('Sisakan minimal satu kompetensi.');
    expect((await correct({ aspek: [...kompetensi([['Sama', 80], ['sama', 90]]), ...pribadi([80, 80, 80, 80, 80])] })).status).toBe(400);
    const renamedPersonality = [...kompetensi(baru), ...pribadi([80, 80, 80, 80, 80]).map((a, i) => (i ? a : { ...a, nama: 'Kerapian' }))];
    expect((await correct({ aspek: renamedPersonality })).body.error.details[0].message).toMatch(/^Unsur kepribadian harus tetap/);

    const res = await correct({ aspek: [...kompetensi(baru), ...pribadi([90, 90, 90, 90, 90])], kompetensiKeahlian: 'Operator CNC Milling' });
    expect(res.status).toBe(200);
    // (90,33 + 90) / 2 = 90,17 dibulatkan 90.
    expect(res.body.data).toMatchObject({
      statusPenilaian: 'menunggu_verifikasi',
      evaluation: { nilaiAkhir: 90, kompetensiKeahlian: 'Operator CNC Milling', correctedBy: ctx.hrd.user.id, corrector: { name: ctx.hrd.user.name }, evaluatedBy: ctx.divisi.user.id },
    });
    expect(res.body.data.evaluation.aspek.filter((a) => a.kelompok === 'kompetensi').map((a) => a.nama)).toEqual(baru.map(([nama]) => nama));
    const log = await prisma.auditLog.findFirst({ where: { entityId: p.id, action: 'koreksi_penilaian' } });
    expect(log).toMatchObject({ userId: ctx.hrd.user.id, oldValue: { nilaiAkhir: 85, kompetensiKeahlian: 'CNC Operator' }, newValue: { nilaiAkhir: 90, kompetensiKeahlian: 'Operator CNC Milling' } });

    expect((await api().post(`${url}/verify`).set(auth(ctx.hrd.token))).body.data).toMatchObject({ statusPenilaian: 'siap_diunduh', evaluation: { nilaiAkhir: 90 } });
    expect((await correct({ aspek: [...kompetensi(baru), ...pribadi([90, 90, 90, 90, 90])] })).status).toBe(409);
  });
});

// Peserta rolling dinilai divisi yang paling lama ia ikuti (permintaan klien 2026-11-20).
describe('divisi penilai peserta rolling', () => {
  const rolling = (id, from, to, mulai, extra = {}) => ({
    id, fromDivisionId: from, fromWorkshopId: null, toDivisionId: to, toWorkshopId: null, tanggalMulai: d(mulai), ...extra,
  });
  const peserta = (divisionId, workshopId = null) => ({ tanggalMasuk: d('2026-01-01'), tanggalSelesai: d('2026-06-30'), divisionId, workshopId });

  it('menghitung hari per divisi; seri dimenangkan divisi yang diikuti lebih akhir; workshop paling lama di divisi itu', () => {
    expect(longestUnit(peserta(2, 7), [])).toEqual({ divisionId: 2, workshopId: 7 });
    // 1 Jan sampai 31 Mei di divisi 1 (151 hari), Juni di divisi 2 (30 hari).
    expect(longestUnit(peserta(2), [rolling(1, 1, 2, '2026-06-01')])).toEqual({ divisionId: 1, workshopId: null });
    // Januari di divisi 1, Februari sampai Juni di divisi 2.
    expect(longestUnit(peserta(2), [rolling(1, 1, 2, '2026-02-01')])).toEqual({ divisionId: 2, workshopId: null });
    // Divisi 1 dua kali (Januari dan Juni, 61 hari) melawan divisi 2 (Februari sampai Mei, 120 hari).
    expect(longestUnit(peserta(1), [rolling(1, 1, 2, '2026-02-01'), rolling(2, 2, 1, '2026-06-01')])).toEqual({ divisionId: 2, workshopId: null });
    // Sama lama (1 Jan-31 Mar dan 1 Apr-29 Jun, masing-masing 90 hari): divisi yang diikuti lebih akhir menang.
    const seri = { ...peserta(2), tanggalSelesai: d('2026-06-29') };
    expect(longestUnit(seri, [rolling(1, 1, 2, '2026-04-01')])).toEqual({ divisionId: 2, workshopId: null });
    // Sehari lebih pendek di divisi 2 (89 hari): divisi 1 menang.
    expect(longestUnit({ ...seri, tanggalSelesai: d('2026-06-28') }, [rolling(1, 1, 2, '2026-04-01')])).toEqual({ divisionId: 1, workshopId: null });
    // Pindah workshop di divisi yang sama: divisi 1 menang, workshop 5 (Januari sampai April) lebih lama dari workshop 6.
    expect(longestUnit(peserta(2), [
      rolling(1, 1, 1, '2026-05-01', { fromWorkshopId: 5, toWorkshopId: 6 }), rolling(2, 1, 2, '2026-06-01', { fromWorkshopId: 6 }),
    ])).toEqual({ divisionId: 1, workshopId: 5 });
  });

  it('peserta yang lebih lama di divisi asal dinilai divisi asal: daftar, detail, kompetensi, kelompok, dan pengingat', async () => {
    const ctx = await setup();
    const picLain = await createUser('divisi', { divisionId: ctx.other.id, email: 'pic-lain@uji.test' });
    const lain = await loginAs('divisi', { divisionId: ctx.other.id });
    // Di Produksi sejak T-180, dirolling ke Maintenance mulai T-40, selesai T-1: 140 hari di Produksi, 40 di Maintenance.
    const p = await ctx.participant({ nama: 'Rolling', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai', divisionId: ctx.other.id });
    await prisma.placementChange.create({
      data: {
        participantId: p.id, jenis: 'rolling', fromDivisionId: ctx.division.id, toDivisionId: ctx.other.id, alasan: 'Kebutuhan Maintenance.',
        tanggalMulai: d(addDays(T, -40)), status: 'disetujui', requestedBy: ctx.hrd.user.id, appliedAt: new Date(),
      },
    });
    await prisma.division.update({ where: { id: ctx.division.id }, data: { aspekPenilaian: ['Perakitan'] } });

    const mine = await api().get('/api/v1/evaluations').set(auth(ctx.divisi.token));
    expect(mine.body.data.map((x) => x.nama)).toEqual(['Rolling']);
    expect(mine.body.data[0]).toMatchObject({ division: { name: 'Produksi' }, penempatanSekarang: { division: { name: 'Maintenance' } } });
    expect((await api().get('/api/v1/evaluations').set(auth(lain.token))).body.data).toEqual([]);
    expect((await api().get(`/api/v1/evaluations/${p.id}`).set(auth(lain.token))).status).toBe(404);

    const detail = await api().get(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token));
    expect(detail.body.data).toMatchObject({ aspekPenilaian: ['Perakitan'], sumberAspek: 'divisi', kompetensiKeahlian: 'Produksi' });
    const saved = await api().put(`/api/v1/evaluations/${p.id}`).set(auth(ctx.divisi.token))
      .send({ aspek: [{ nama: 'Perakitan', kelompok: 'kompetensi', nilai: 85 }, ...pribadi([80, 80, 80, 80, 80])], tandaTangan: TTD });
    expect(saved.status).toBe(200);
    expect((await api().put(`/api/v1/evaluations/${p.id}`).set(auth(lain.token)).send(nilai([80, 80, 80, 80]))).status).toBe(404);

    const byDivision = (id) => api().get(`/api/v1/evaluations?divisionId=${id}`).set(auth(ctx.hrd.token));
    expect((await byDivision(ctx.division.id)).body.meta.total).toBe(1);
    expect((await byDivision(ctx.other.id)).body.meta.total).toBe(0);
    const groups = await api().get('/api/v1/evaluations/groups').set(auth(ctx.hrd.token));
    expect(groups.body.data.map((g) => g.division)).toEqual([{ id: ctx.division.id, name: 'Produksi' }]);

    await api().post(`/api/v1/evaluations/${p.id}/return`).set(auth(ctx.hrd.token)).send({ alasan: 'Periksa lagi.' });
    expect(await inboxOf(picLain.id, 'nilai-perlu-perbaikan')).toHaveLength(0);
    expect(await sendEvaluationReminders()).toEqual({ reminded: 1 });
    expect(await inboxOf(picLain.id, 'pengingat-penilaian')).toHaveLength(0);
    const notes = await prisma.inboxNotification.findMany({ where: { jenis: { in: ['pengingat-penilaian', 'nilai-perlu-perbaikan'] } }, include: { user: { select: { email: true } } } });
    expect(notes.map((n) => n.user.email)).toEqual(['pic@uji.test', 'pic@uji.test']);
    expect(notes.find((n) => n.jenis === 'pengingat-penilaian').isi).toContain('di Produksi');
  });

  it('peserta yang lebih lama di divisi tujuan dinilai divisi tujuan', async () => {
    const ctx = await setup();
    const lain = await loginAs('divisi', { divisionId: ctx.other.id });
    const p = await ctx.participant({ nama: 'Pindah Awal', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai', divisionId: ctx.other.id });
    await prisma.placementChange.create({
      data: {
        participantId: p.id, jenis: 'rolling', fromDivisionId: ctx.division.id, toDivisionId: ctx.other.id, alasan: 'x',
        tanggalMulai: d(addDays(T, -150)), status: 'disetujui', requestedBy: ctx.hrd.user.id, appliedAt: new Date(),
      },
    });
    expect((await api().get('/api/v1/evaluations').set(auth(ctx.divisi.token))).body.data).toEqual([]);
    const theirs = await api().get('/api/v1/evaluations').set(auth(lain.token));
    expect(theirs.body.data.map((x) => x.nama)).toEqual(['Pindah Awal']);
    expect(theirs.body.data[0].penempatanSekarang).toBeUndefined();
  });
});

describe('penanda tangan sertifikat ditetapkan di kode (2026-11-20)', () => {
  it('nama dan jabatan tetap, tanda tangan dari assets/sertifikat, tanpa cap', async () => {
    const signer = await certificateSigner();
    expect(signer).toMatchObject({ signerName: 'Fajar Budi Laksono, M.Eng', signerTitle: 'Direktur Operasional' });
    await access(path.join(ASSET_DIR, 'tanda-tangan.png'));
    expect(Buffer.isBuffer(signer.signature)).toBe(true);
    expect(signer.stamp).toBeUndefined();
  });
});

// Divisi menandatangani saat mengirim nilai (permintaan klien 2026-11-20); tanda tangan dicetak di daftar nilai sertifikat.
describe('tanda tangan penanggung jawab saat mengirim nilai', () => {
  it('wajib PNG, tersimpan bersama nilai, bisa dilihat HRD, dan diganti saat nilai dikirim ulang', async () => {
    const ctx = await setup();
    const p = await ctx.participant({ nama: 'Bima', masuk: addDays(T, -180), selesai: addDays(T, -1), status: 'selesai' });
    const url = `/api/v1/evaluations/${p.id}`;
    const send = (extra) => api().put(url).set(auth(ctx.divisi.token)).send({ ...nilai([80, 80, 80, 80]), ...extra });

    const unsigned = await send({ tandaTangan: undefined });
    expect(unsigned.status).toBe(400);
    expect(unsigned.body.error.details).toContainEqual({ field: 'tandaTangan', message: 'Tanda tangani dulu sebelum mengirim nilai ke HRD.' });
    const notPng = await send({ tandaTangan: `data:image/png;base64,${Buffer.from('%PDF-1.4 bukan gambar').toString('base64')}` });
    expect(notPng.status).toBe(400);
    expect(notPng.body.error.details[0].field).toBe('tandaTangan');
    const broken = await send({ tandaTangan: BROKEN_TTD });
    expect(broken.status).toBe(400);
    expect(broken.body.error.details[0].field).toBe('tandaTangan');
    expect(await prisma.file.count({ where: { category: 'tanda_tangan_nilai' } })).toBe(0);
    expect(await prisma.participantEvaluation.count()).toBe(0);

    const first = await send();
    expect(first.status).toBe(200);
    const fileId = first.body.data.evaluation.signatureFileId;
    expect(fileId).toEqual(expect.any(Number));
    expect(await prisma.file.findUnique({ where: { id: fileId } })).toMatchObject({ category: 'tanda_tangan_nilai', mime: 'image/png', uploadedBy: ctx.divisi.user.id });
    expect((await api().get(`/api/v1/files/${fileId}`).set(auth(ctx.hrd.token))).status).toBe(200);

    await api().post(`${url}/return`).set(auth(ctx.hrd.token)).send({ alasan: 'Periksa lagi.' });
    const again = await send();
    expect(again.body.data.evaluation.signatureFileId).not.toBe(fileId);
    const verified = await api().post(`${url}/verify`).set(auth(ctx.hrd.token));
    expect(verified.body.data.statusPenilaian).toBe('siap_diunduh');
  });
});
