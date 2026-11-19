import ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { sendRoutineReminders, updateDailyStatuses } from '../src/modules/participants/participant-jobs.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, companyId, createFile, createSchool, createUser, inboxOf, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

let seq = 0;
async function base() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const other = await prisma.division.create({ data: { name: 'Maintenance' } });
  const pic = await createUser('divisi', { divisionId: division.id, email: 'pic@uji.test', name: 'PIC Produksi' });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool({ name: 'SMK Bermou', contactEmail: null });
  const surat = await createFile('surat_pengajuan');
  const quota = (jenis = 'rutin', divisionId = division.id) => prisma.placementRequest.create({
    data: { nomor: `REQ-2099-${++seq}`, divisionId, picUserId: pic.id, jumlah: 10, jenis, status: 'dibuka', alasan: 'x', periodeMulai: d(T), periodeSelesai: d(addDays(T, 100)), batasPendaftaran: d(addDays(T, 5)), majors: { create: [{ majorId: major.id }] } },
  });
  const rutin = await quota();
  const hrd = await loginAs('hrd');
  async function participant({ masuk, selesai, status = 'aktif', request = rutin, divisionId = division.id, nama }) {
    seq += 1;
    const app = await prisma.application.create({
      data: {
        noRegistrasi: `REG-2099-${seq}`, requestId: request.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
        students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama: nama ?? `Peserta ${seq}`, majorId: major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, phone: '0812', status: 'diterima' }] },
      },
      include: { students: true },
    });
    return prisma.participant.create({
      data: {
        kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, applicationStudentId: app.students[0].id, requestId: request.id, nama: nama ?? `Peserta ${seq}`, schoolId: school.id, majorId: major.id,
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(masuk), tanggalSelesai: d(selesai), divisionId, status,
      },
    });
  }
  return { division, other, pic, major, school, quota, rutin, hrd, participant };
}

// Data PKL Berjalan dan PKL Kunci digabung ke Master Data sebagai saringan `periode` (2026-11-10).
describe('Master Data: saringan periode PKL Berjalan dan PKL Kunci', () => {
  const list = (ctx, query, token = ctx.hrd.token) => api().get(`/api/v1/participants?${query}`).set(auth(token));
  const names = async (ctx, query) => (await list(ctx, `${query}&sort=tanggalMasuk`)).body.data.map((p) => p.nama);

  it('irisan tanggal: peserta lintas tahun muncul di kedua tahun', async () => {
    const ctx = await base();
    await ctx.participant({ masuk: '2026-11-01', selesai: '2027-03-31', nama: 'Lintas Tahun' });
    await ctx.participant({ masuk: '2027-06-01', selesai: '2027-08-31', nama: 'Hanya 2027' });
    await ctx.participant({ masuk: '2025-01-01', selesai: '2025-06-30', nama: 'Tahun Lalu' });
    expect(await names(ctx, 'periode=2026')).toEqual(['Lintas Tahun']);
    expect(await names(ctx, 'periode=2027')).toEqual(['Lintas Tahun', 'Hanya 2027']);
    expect(await names(ctx, 'periode=2028')).toEqual([]);
    expect((await list(ctx, 'periode=2027')).body.meta.periode).toEqual({ jenis: 'tahun', start: '2027-01-01', end: '2027-12-31', judul: 'PKL Berjalan 2027' });
    expect((await list(ctx, 'periode=27')).status).toBe(400);
  });

  it('PKL Kunci memakai rentang cut-off 26-25 dari settings', async () => {
    const ctx = await base();
    await ctx.participant({ masuk: '2027-01-20', selesai: '2027-01-26', nama: 'Menyentuh awal' });
    await ctx.participant({ masuk: '2027-02-25', selesai: '2027-03-30', nama: 'Menyentuh akhir' });
    await ctx.participant({ masuk: '2027-01-01', selesai: '2027-01-25', nama: 'Sebelum periode' });
    await ctx.participant({ masuk: '2027-02-26', selesai: '2027-03-30', nama: 'Sesudah periode' });
    const res = await list(ctx, 'periode=2027-02&sort=tanggalMasuk');
    expect(res.body.meta.periode).toEqual({ jenis: 'cutoff', start: '2027-01-26', end: '2027-02-25', judul: 'PKL Kunci periode Februari 2027' });
    expect(res.body.data.map((p) => p.nama)).toEqual(['Menyentuh awal', 'Menyentuh akhir']);
    const dtech = await companyId('dtech');
    await prisma.setting.create({ data: { key: 'cutoff_start_day', value: 21, companyId: dtech } });
    await prisma.setting.create({ data: { key: 'cutoff_end_day', value: 20, companyId: dtech } });
    expect((await list(ctx, 'periode=2027-02')).body.meta.periode).toMatchObject({ start: '2027-01-21', end: '2027-02-20' });
  });

  it('digabung dengan filter lain, scoping divisi, dan unduhan Excel berjudul periode', async () => {
    const ctx = await base();
    await ctx.participant({ masuk: '2027-03-01', selesai: '2027-05-01', nama: '=Rumus Nama' });
    await ctx.participant({ masuk: '2027-03-01', selesai: '2027-05-01', nama: 'Divisi Lain', divisionId: ctx.other.id, status: 'selesai' });
    await ctx.participant({ masuk: '2026-01-05', selesai: '2026-03-01', nama: 'Tahun Lalu', status: 'selesai' });
    expect((await list(ctx, 'periode=2027&status=selesai')).body.data.map((p) => p.nama)).toEqual(['Divisi Lain']);
    expect((await list(ctx, 'periode=2027')).body.meta.statusCounts).toMatchObject({ selesai: 1 });
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    expect((await list(ctx, 'periode=2027', divisi.token)).body.data.map((p) => p.nama)).toEqual(['=Rumus Nama']);

    const xlsx = await api().get('/api/v1/participants/export?periode=2027-03').set(auth(ctx.hrd.token)).buffer(true).parse((res, cb) => {
      const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(xlsx.headers['content-disposition']).toMatch(/master-data-pkl-[a-z]+-pkl-kunci-2027-03-\d{4}-\d{2}-\d{2}\.xlsx/);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(xlsx.body);
    const sheet = book.worksheets[0];
    expect(sheet.getCell('A1').value).toMatch(/^Data PKL Kunci periode Maret 2027/);
    expect(sheet.getCell('A2').value).toBe('2 peserta. Filter: PKL Kunci periode Maret 2027 (26 Februari 2027 sampai 25 Maret 2027).');
    expect(sheet.rowCount).toBe(6);
    const sekolah = await loginAs('pemohon');
    expect((await list(ctx, 'periode=2027', sekolah.token)).status).toBe(403);
    expect((await api().get('/api/v1/reports/pkl-berjalan?year=2027').set(auth(ctx.hrd.token))).status).toBe(404);
  });
});

describe('job harian status peserta', () => {
  it('Siap Mulai menjadi Aktif pada tanggal masuk, Aktif menjadi Selesai setelah tanggal selesai', async () => {
    const ctx = await base();
    const mulaiHariIni = await ctx.participant({ masuk: T, selesai: addDays(T, 30), status: 'siap_mulai' });
    const besok = await ctx.participant({ masuk: addDays(T, 1), selesai: addDays(T, 30), status: 'siap_mulai' });
    const lewat = await ctx.participant({ masuk: addDays(T, -60), selesai: addDays(T, -1), status: 'aktif' });
    const hariTerakhir = await ctx.participant({ masuk: addDays(T, -60), selesai: T, status: 'aktif' });
    const belumSiap = await ctx.participant({ masuk: T, selesai: addDays(T, 30), status: 'data_lengkap' });
    expect(await updateDailyStatuses(T)).toEqual({ aktif: 1, selesai: 1 });
    const status = async (p) => (await prisma.participant.findUnique({ where: { id: p.id } })).status;
    expect(await status(mulaiHariIni)).toBe('aktif');
    expect(await status(besok)).toBe('siap_mulai');
    expect(await status(lewat)).toBe('selesai');
    expect(await status(hariTerakhir)).toBe('aktif');
    expect(await status(belumSiap)).toBe('data_lengkap');
    expect(await updateDailyStatuses(T)).toEqual({ aktif: 0, selesai: 0 });
    expect(await prisma.auditLog.count({ where: { entity: 'participants', action: 'status', userId: null } })).toBe(2);
  });
});

describe('pengingat kebutuhan rutin H-14', () => {
  it('tepat sasaran, digabung per PIC, tidak ganda, tidak untuk kebutuhan tambahan', async () => {
    const ctx = await base();
    const tambahan = await ctx.quota('tambahan');
    await ctx.participant({ masuk: addDays(T, -60), selesai: addDays(T, 5), nama: 'Rutin 5 hari' });
    await ctx.participant({ masuk: addDays(T, -60), selesai: addDays(T, 30), nama: 'Rutin 30 hari', status: 'siap_mulai' });
    await ctx.participant({ masuk: addDays(T, -60), selesai: addDays(T, 31), nama: 'Rutin 31 hari' });
    await ctx.participant({ masuk: addDays(T, -60), selesai: addDays(T, 5), nama: 'Tambahan', request: tambahan });
    await ctx.participant({ masuk: addDays(T, -60), selesai: addDays(T, 5), nama: 'Belum siap', status: 'data_lengkap' });

    expect(await sendRoutineReminders(T)).toEqual({ reminded: 2 });
    // PIC diingatkan lewat notifikasi aplikasi (2026-11-19); DBIS tetap, email tidak lagi.
    const rows = await prisma.notificationOutbox.findMany({ where: { recipient: 'pic@uji.test' } });
    expect(rows.map((r) => r.channel)).toEqual(['dbis']);
    const notes = await prisma.inboxNotification.findMany({ where: { userId: ctx.pic.id, jenis: 'pengingat-kebutuhan' } });
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ judul: '2 peserta di Produksi segera selesai', tautan: '/kebutuhan/baru' });
    expect(notes[0].isi).toContain('Rutin 5 hari');
    expect(notes[0].isi).toContain('Rutin 30 hari');
    expect(notes[0].isi).not.toMatch(/Rutin 31 hari|Tambahan|Belum siap/);

    expect(await sendRoutineReminders(T)).toEqual({ reminded: 0 });
    expect(await sendRoutineReminders(addDays(T, 1))).toEqual({ reminded: 1 });
    expect(await prisma.inboxNotification.count({ where: { userId: ctx.pic.id, jenis: 'pengingat-kebutuhan' } })).toBe(2);
  });

  it('PIC nonaktif dilewati tanpa mengklaim pengingat', async () => {
    const ctx = await base();
    await ctx.participant({ masuk: addDays(T, -60), selesai: addDays(T, 5) });
    await prisma.user.update({ where: { id: ctx.pic.id }, data: { isActive: false } });
    expect(await sendRoutineReminders(T)).toEqual({ reminded: 0 });
    expect(await prisma.reminderLog.count()).toBe(0);
  });
});

describe('perpanjangan', () => {
  it('peserta yang sudah mundur: pengajuan lama tidak bisa disetujui, tetapi bisa ditolak', async () => {
    const ctx = await base();
    const p = await ctx.participant({ masuk: addDays(T, -30), selesai: addDays(T, 20) });
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    const created = await api().post('/api/v1/extension-requests').set(auth(divisi.token)).send({ participantId: p.id, alasan: 'Proyek belum selesai.', tanggalSelesaiBaru: addDays(T, 50) });
    const { id } = created.body.data;
    await prisma.participant.update({ where: { id: p.id }, data: { status: 'mengundurkan_diri' } });

    const res = await api().post(`/api/v1/extension-requests/${id}/approve`).set(auth(ctx.hrd.token));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATE');
    const row = await prisma.participant.findUnique({ where: { id: p.id } });
    expect(row.tanggalSelesai).toEqual(d(addDays(T, 20)));
    expect(await prisma.letter.count({ where: { type: 'perpanjangan' } })).toBe(0);

    const rejected = await api().post(`/api/v1/extension-requests/${id}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'Peserta sudah mengundurkan diri.' });
    expect(rejected.status).toBe(200);
  });

  it('HRD mengajukan, Divisi lalu HRD menyetujui, tanggal selesai berubah dan surat terkirim', async () => {
    const ctx = await base();
    const p = await ctx.participant({ masuk: addDays(T, -30), selesai: addDays(T, 20) });
    const create = (body, token = ctx.hrd.token) => api().post('/api/v1/extension-requests').set(auth(token)).send({ participantId: p.id, ...body });
    expect((await create({ alasan: 'x', tanggalSelesaiBaru: addDays(T, 10) })).body.error.details[0].field).toBe('tanggalSelesaiBaru');
    const created = await create({ alasan: 'Proyek belum selesai.', tanggalSelesaiBaru: addDays(T, 50) });
    expect(created.body.data.status).toBe('diajukan');
    expect((await create({ alasan: 'lagi', tanggalSelesaiBaru: addDays(T, 60) })).status).toBe(409);
    // PIC diberi tahu lewat notifikasi aplikasi (2026-11-19), bukan email.
    expect(await prisma.notificationOutbox.count({ where: { recipient: 'pic@uji.test' } })).toBe(0);
    expect((await inboxOf(ctx.pic.id, 'perpanjangan-menunggu')).map((n) => n.tautan)).toEqual(['/perpanjangan']);

    const id = created.body.data.id;
    const approve = (token) => api().post(`/api/v1/extension-requests/${id}/approve`).set(auth(token));
    expect((await approve(ctx.hrd.token)).body.message).toBe('Perpanjangan menunggu persetujuan Divisi lebih dulu.');
    const otherDivisi = await loginAs('divisi', { divisionId: ctx.other.id });
    expect((await approve(otherDivisi.token)).status).toBe(404);
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    expect((await approve(divisi.token)).body.data.status).toBe('disetujui_divisi');
    const done = await approve(ctx.hrd.token);
    expect(done.body.data.status).toBe('disetujui');

    const updated = await prisma.participant.findUnique({ where: { id: p.id } });
    expect(updated.tanggalSelesai.toISOString().slice(0, 10)).toBe(addDays(T, 50));
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: p.id, action: 'update_penempatan' } });
    expect(log).toMatchObject({ reason: 'Perpanjangan disetujui: Proyek belum selesai.', oldValue: { tanggalSelesai: addDays(T, 20) }, newValue: { tanggalSelesai: addDays(T, 50) } });
    const letter = await prisma.letter.findFirst({ where: { type: 'perpanjangan' }, include: { deliveries: true } });
    expect(letter.status).toBe('terkirim');
    expect(letter.deliveries.map((x) => x.recipient).sort()).toEqual(['guru@smk.test', p.email].sort());
    expect((await approve(ctx.hrd.token)).status).toBe(409);
  });

  it('pengajuan oleh Divisi langsung tercatat disetujui divisi; penolakan wajib beralasan', async () => {
    const ctx = await base();
    const p = await ctx.participant({ masuk: addDays(T, -30), selesai: addDays(T, 20) });
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    const created = await api().post('/api/v1/extension-requests').set(auth(divisi.token)).send({ participantId: p.id, alasan: 'Butuh tenaga.', tanggalSelesaiBaru: addDays(T, 40) });
    expect(created.body.data).toMatchObject({ status: 'disetujui_divisi', divisiApprovedBy: divisi.user.id });
    expect((await api().post(`/api/v1/extension-requests/${created.body.data.id}/reject`).set(auth(ctx.hrd.token)).send({})).status).toBe(400);
    const rejected = await api().post(`/api/v1/extension-requests/${created.body.data.id}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'Kuota penggantinya sudah ada.' });
    expect(rejected.body.data).toMatchObject({ status: 'ditolak', rejectReason: 'Kuota penggantinya sudah ada.' });
    expect((await api().get('/api/v1/extension-requests?status=ditolak').set(auth(divisi.token))).body.meta.total).toBe(1);
  });
});

describe('surat lanjutan dan akhiri PKL', () => {
  it('permohonan: draft, setujui, kirim ke email kontak sekolah', async () => {
    const ctx = await base();
    const gen = await api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'permohonan', schoolId: ctx.school.id, requestId: ctx.rutin.id });
    expect(gen.status).toBe(201);
    expect(gen.body.data).toMatchObject({ type: 'permohonan', status: 'draft' });
    const id = gen.body.data.id;
    expect((await api().post(`/api/v1/letters/${id}/send`).set(auth(ctx.hrd.token))).status).toBe(409);
    expect((await api().post(`/api/v1/letters/${id}/approve`).set(auth(ctx.hrd.token))).body.data.status).toBe('disetujui');
    const noContact = await api().post(`/api/v1/letters/${id}/send`).set(auth(ctx.hrd.token));
    expect(noContact.body.error.code).toBe('NO_RECIPIENT');
    await prisma.school.update({ where: { id: ctx.school.id }, data: { contactEmail: 'tu@smk.test' } });
    const sent = await api().post(`/api/v1/letters/${id}/send`).set(auth(ctx.hrd.token));
    expect(sent.body.data.status).toBe('terkirim');
    expect(sent.body.data.deliveries.map((x) => x.recipient)).toEqual(['tu@smk.test']);
    const letterMail = await prisma.notificationOutbox.findFirst({ where: { recipient: 'tu@smk.test', channel: 'email' } });
    expect(letterMail.body).toContain('Bersama email ini kami kirimkan surat permohonan peserta PKL dari PT DTech Inovasi Indonesia dengan nomor');
  });

  it('setujui dan kirim massal: draft dan disetujui terkirim, yang tanpa penerima atau sudah terkirim dilaporkan', async () => {
    const ctx = await base();
    const gen = async () => (await api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'permohonan', schoolId: ctx.school.id, requestId: ctx.rutin.id })).body.data;
    const bulk = (ids) => api().post('/api/v1/letters/bulk/approve-send').set(auth(ctx.hrd.token)).send({ ids });
    const [a, b] = [await gen(), await gen()];
    await api().post(`/api/v1/letters/${b.id}/approve`).set(auth(ctx.hrd.token));
    expect((await bulk([])).status).toBe(400);

    const noContact = await bulk([a.id]);
    expect(noContact.body.data.gagal).toEqual([{ id: a.id, nomor: a.nomor, message: expect.stringContaining('email kontak') }]);
    expect((await prisma.letter.findUnique({ where: { id: a.id } })).status).toBe('disetujui');

    await prisma.school.update({ where: { id: ctx.school.id }, data: { contactEmail: 'tu@smk.test' } });
    const res = await bulk([a.id, b.id]);
    expect(res.body.message).toBe('2 surat disetujui dan dikirim.');
    expect((await prisma.letter.findMany({ where: { id: { in: [a.id, b.id] } } })).map((l) => l.status)).toEqual(['terkirim', 'terkirim']);
    expect((await bulk([a.id])).body.data.gagal[0].message).toBe('Surat sudah terkirim.');
    const divisi = await loginAs('divisi');
    expect((await api().post('/api/v1/letters/bulk/approve-send').set(auth(divisi.token)).send({ ids: [a.id] })).status).toBe(403);
  });

  it('keterangan PKL hanya untuk peserta Aktif atau Selesai', async () => {
    const ctx = await base();
    const waiting = await ctx.participant({ masuk: T, selesai: addDays(T, 30), status: 'data_lengkap' });
    const done = await ctx.participant({ masuk: addDays(T, -90), selesai: addDays(T, -1), status: 'selesai' });
    const gen = (p) => api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'keterangan_pkl', participantId: p.id });
    expect((await gen(waiting)).status).toBe(409);
    expect((await gen(done)).body.data).toMatchObject({ type: 'keterangan_pkl', status: 'draft', participant: { id: done.id } });
  });

  it('Dikembalikan mencatat alasan dan membuat surat pengembalian draft; Mengundurkan Diri tanpa surat', async () => {
    const ctx = await base();
    const a = await ctx.participant({ masuk: addDays(T, -10), selesai: addDays(T, 30) });
    const b = await ctx.participant({ masuk: addDays(T, -10), selesai: addDays(T, 30) });
    const end = (p, body) => api().post(`/api/v1/participants/${p.id}/end`).set(auth(ctx.hrd.token)).send(body);
    expect((await end(a, { status: 'dikembalikan', jenis: 'pelanggaran' })).status).toBe(400);
    const noKind = await end(a, { status: 'dikembalikan', alasan: 'Melanggar tata tertib berulang.' });
    expect(noKind.body.error.details[0].field).toBe('jenis');
    const noCategory = await end(a, { status: 'dikembalikan', jenis: 'pelanggaran', alasan: 'Melanggar tata tertib berulang.' });
    expect(noCategory.body.error.details[0].field).toBe('kategori');
    expect((await end(a, { status: 'dikembalikan', jenis: 'pelanggaran', kategori: 'kedisiplinan', alasan: 'Melanggar tata tertib berulang.' })).body.data.status).toBe('dikembalikan');
    expect((await prisma.letter.findFirst({ where: { participantId: a.id } }))).toMatchObject({ type: 'pengembalian_pelanggaran', status: 'draft' });
    expect((await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: a.id, action: 'status' } })).reason).toBe('Melanggar tata tertib berulang.');
    expect((await end(a, { status: 'mengundurkan_diri', alasan: 'x' })).status).toBe(409);
    await end(b, { status: 'mengundurkan_diri', alasan: 'Pindah sekolah.' });
    expect(await prisma.letter.count({ where: { participantId: b.id } })).toBe(0);
  });

  it('jenis pengembalian menentukan suratnya: ditarik instansi atau dikeluarkan', async () => {
    const ctx = await base();
    const end = (p, body) => api().post(`/api/v1/participants/${p.id}/end`).set(auth(ctx.hrd.token)).send(body);
    const ditarik = await ctx.participant({ masuk: addDays(T, -10), selesai: addDays(T, 30) });
    const keluar = await ctx.participant({ masuk: addDays(T, -10), selesai: addDays(T, 30) });
    await end(ditarik, { status: 'dikembalikan', jenis: 'ditarik_instansi', alasan: 'Ditarik sekolah untuk ujian.' });
    await end(keluar, { status: 'dikembalikan', jenis: 'dikeluarkan', kategori: 'absensi', alasan: 'Tidak hadir dua minggu tanpa keterangan.' });
    expect((await prisma.letter.findFirst({ where: { participantId: ditarik.id } })).type).toBe('pengembalian');
    const letter = await prisma.letter.findFirst({ where: { participantId: keluar.id } });
    expect(letter).toMatchObject({ type: 'pemberhentian', status: 'draft' });
    // Pengembalian dan PKL dikeluarkan berbagi urutan kode 15: surat pengembalian di atas 15.001, yang ini 15.002.
    expect((await prisma.letter.findFirst({ where: { participantId: ditarik.id } })).nomor).toMatch(/^15\.001\/DTECH-HR\//);
    expect(letter.nomor).toMatch(/^15\.002\/DTECH-HR\//);
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: keluar.id, action: 'status' } });
    expect(log.newValue).toEqual({ status: 'dikembalikan', jenis: 'dikeluarkan', kategori: 'absensi' });
  });

  it('nomor surat mengikuti format DTECH per jenis; jenis dengan format sama berbagi urutan', async () => {
    const ctx = await base();
    const done = await ctx.participant({ masuk: addDays(T, -90), selesai: addDays(T, -1), status: 'selesai' });
    const gen = () => api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'keterangan_pkl', participantId: done.id });
    const perm = () => api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'permohonan', schoolId: ctx.school.id, requestId: ctx.rutin.id });
    const year = T.slice(0, 4);
    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][Number(T.slice(5, 7)) - 1];
    expect((await gen()).body.data.nomor).toBe(`69.001/DTECH/SKM/${roman}/${year}`);
    expect((await perm()).body.data.nomor).toBe(`11.001/DTECH-HRD/${roman}/${year}`);
    // Permohonan memakai urutan kode 11 yang sama dengan balasan dan perpanjangan; surat keterangan punya urutan sendiri.
    expect((await perm()).body.data.nomor).toBe(`11.002/DTECH-HRD/${roman}/${year}`);
    expect((await gen()).body.data.nomor).toBe(`69.002/DTECH/SKM/${roman}/${year}`);
  });

  it('filter peserta yang akan selesai dalam N hari', async () => {
    const ctx = await base();
    await ctx.participant({ masuk: addDays(T, -30), selesai: addDays(T, 10), nama: 'Segera' });
    await ctx.participant({ masuk: addDays(T, -30), selesai: addDays(T, 40), nama: 'Masih lama' });
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    const res = await api().get('/api/v1/participants?selesaiDalam=14').set(auth(divisi.token));
    expect(res.body.data.map((p) => p.nama)).toEqual(['Segera']);
  });
});
