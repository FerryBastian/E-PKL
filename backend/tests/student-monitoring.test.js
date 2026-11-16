import ExcelJS from 'exceljs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, companyId, createFile, createSchool, createUser, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
const originalMode = env.dbis.mode;
beforeEach(resetDb);
afterEach(() => { env.dbis.mode = originalMode; });

let seq = 0;
async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const pic = await createUser('divisi', { divisionId: division.id });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool({ name: 'SMK Pemantau' });
  const otherSchool = await createSchool({ name: 'SMK Lain' });
  const surat = await createFile('surat_pengajuan');
  const quota = await prisma.placementRequest.create({
    data: { nomor: 'REQ-2099-1', divisionId: division.id, picUserId: pic.id, jumlah: 10, jenis: 'rutin', status: 'dibuka', alasan: 'x', periodeMulai: d(addDays(T, -90)), periodeSelesai: d(addDays(T, 90)) },
  });
  // `unit` untuk siswa perusahaan lain: { companyId, divisionId, requestId } milik perusahaan itu.
  async function participant({ masuk, selesai, status = 'aktif', schoolId = school.id, nama, unit = null }) {
    seq += 1;
    const { requestId = quota.id, divisionId = division.id, ...owner } = unit ?? {};
    const app = await prisma.application.create({
      data: {
        ...owner, noRegistrasi: `REG-2099-${seq}`, requestId, schoolId, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
        students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama, majorId: major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, phone: '0812', status: 'diterima' }] },
      },
      include: { students: true },
    });
    return prisma.participant.create({
      data: {
        ...owner, kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, applicationStudentId: app.students[0].id, requestId, nama, schoolId, majorId: major.id,
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(masuk), tanggalSelesai: d(selesai), divisionId, status,
      },
    });
  }
  const pemohon = await loginAs('pemohon', { schoolId: school.id });
  return { school, otherSchool, participant, pemohon };
}

describe('monitoring siswa untuk akun instansi', () => {
  it('hanya menampilkan siswa instansinya yang sedang atau sudah PKL, dengan jumlah per kelompok', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Andi Aktif', masuk: addDays(T, -40), selesai: addDays(T, 60) });
    await ctx.participant({ nama: 'Sari Selesai', masuk: addDays(T, -200), selesai: addDays(T, -20), status: 'selesai' });
    await ctx.participant({ nama: 'Mira Menunggu', masuk: addDays(T, 10), selesai: addDays(T, 100), status: 'menunggu_data' });
    await ctx.participant({ nama: 'Lain Sekolah', masuk: addDays(T, -40), selesai: addDays(T, 60), schoolId: ctx.otherSchool.id });

    const res = await api().get('/api/v1/my/students').set(auth(ctx.pemohon.token));
    expect(res.status).toBe(200);
    expect(res.body.data.map((s) => s.nama)).toEqual(['Andi Aktif']);
    expect(res.body.meta.statusCounts).toEqual({ aktif: 1, selesai: 1, berhenti: 0, semua: 2 });
    expect(res.body.data[0]).not.toHaveProperty('noRekening');
    const done = await api().get('/api/v1/my/students?status=selesai').set(auth(ctx.pemohon.token));
    expect(done.body.data.map((s) => s.nama)).toEqual(['Sari Selesai']);

    const hrd = await loginAs('hrd');
    expect((await api().get('/api/v1/my/students').set(auth(hrd.token))).status).toBe(403);
  });

  it('aktivitas dari DBIS (mock): rekap sesuai baris absensi, tidak melewati hari ini, tetap sama saat dibuka ulang, dan tidak disimpan', async () => {
    const ctx = await setup();
    const s = await ctx.participant({ nama: 'Andi Aktif', masuk: addDays(T, -75), selesai: addDays(T, 60) });
    const url = `/api/v1/my/students/${s.id}/activity`;
    const res = await api().get(url).set(auth(ctx.pemohon.token));
    expect(res.status).toBe(200);
    const body = res.body.data;
    expect(body).toMatchObject({ available: true, bulan: T.slice(0, 7), student: { nama: 'Andi Aktif' }, progress: { hariKe: 76, totalHari: 136 } });
    expect(body.months[0]).toBe(addDays(T, -75).slice(0, 7));
    expect(body.attendance.every((a) => a.tanggal >= body.range.from && a.tanggal <= T)).toBe(true);
    const { summary, attendance } = body;
    expect(summary.hariKerja).toBe(attendance.length);
    expect(summary.hadir + summary.terlambat + summary.pulangAwal + summary.izin + summary.sakit + summary.kegiatanSekolah + summary.cuti + summary.alfa).toBe(attendance.length);
    expect(summary.totalMenit).toBe(summary.worktimeMenit - summary.lostTimeMenit);
    // Minggu libur; Sabtu hari kerja 5 jam (workflow bagian 10).
    expect(attendance.some((a) => new Date(`${a.tanggal}T00:00:00Z`).getUTCDay() === 0)).toBe(false);
    expect(summary.lostTimeMenit).toBe(attendance.reduce((n, a) => n + a.lostTimeMenit, 0));
    expect(body.scores.evaluations.length).toBe(2);
    expect(body.nilaiAkhir).toBeNull();

    const again = await api().get(url).set(auth(ctx.pemohon.token));
    expect(again.body.data.attendance).toEqual(attendance);
    const logs = await prisma.dbisSyncLog.findMany({ where: { entity: 'participants', entityId: s.id, direction: 'masuk' } });
    expect(logs).toHaveLength(2);
    expect(logs[0].response).toEqual({ absensi: attendance.length, izin: body.leaves.length, penilaian: 2 });

    const outside = await api().get(`${url}?bulan=2001-01`).set(auth(ctx.pemohon.token));
    expect(outside.status).toBe(400);
  });

  it('siswa yang berhenti lebih awal tampil di tab Berhenti dengan cara berhentinya, tanpa alasan bebas dari HRD', async () => {
    const ctx = await setup();
    const hrd = await loginAs('hrd');
    const kembali = await ctx.participant({ nama: 'Budi Kembali', masuk: addDays(T, -40), selesai: addDays(T, 60) });
    const mundur = await ctx.participant({ nama: 'Cici Mundur', masuk: addDays(T, -40), selesai: addDays(T, 60) });
    await ctx.participant({ nama: 'Andi Aktif', masuk: addDays(T, -40), selesai: addDays(T, 60) });
    const end = (p, body) => api().post(`/api/v1/participants/${p.id}/end`).set(auth(hrd.token)).send(body);
    expect((await end(kembali, { status: 'dikembalikan', jenis: 'pelanggaran', kategori: 'kedisiplinan', alasan: 'Rahasia internal HRD.' })).status).toBe(200);
    await end(mundur, { status: 'mengundurkan_diri', alasan: 'Pindah sekolah.' });
    // Berhenti sepuluh hari lalu: bulan dan hari ke- di detail tidak melewati tanggal itu.
    await prisma.auditLog.updateMany({ where: { entity: 'participants', entityId: kembali.id, action: 'status' }, data: { createdAt: d(addDays(T, -10)) } });

    const res = await api().get('/api/v1/my/students?status=berhenti').set(auth(ctx.pemohon.token));
    expect(res.body.meta.statusCounts).toEqual({ aktif: 1, selesai: 0, berhenti: 2, semua: 3 });
    const byName = Object.fromEntries(res.body.data.map((s) => [s.nama, s]));
    expect(byName['Budi Kembali']).toMatchObject({ status: 'dikembalikan', berakhir: { tanggal: addDays(T, -10), jenis: 'pelanggaran', kategori: 'kedisiplinan' } });
    expect(byName['Cici Mundur']).toMatchObject({ status: 'mengundurkan_diri', berakhir: { tanggal: T, jenis: null, kategori: null } });
    expect(JSON.stringify(res.body)).not.toContain('Rahasia internal HRD');
    expect((await api().get('/api/v1/my/students?status=semua').set(auth(ctx.pemohon.token))).body.data).toHaveLength(3);

    env.dbis.mode = 'manual';
    const detail = await api().get(`/api/v1/my/students/${kembali.id}/activity`).set(auth(ctx.pemohon.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.student.berakhir).toMatchObject({ jenis: 'pelanggaran', kategori: 'kedisiplinan' });
    expect(detail.body.data.progress.hariKe).toBe(31);
    expect(JSON.stringify(detail.body)).not.toContain('Rahasia internal HRD');
  });

  it('siswa instansi lain tidak bisa dibuka; mode manual menyatakan data belum tersambung', async () => {
    const ctx = await setup();
    const foreign = await ctx.participant({ nama: 'Lain', masuk: addDays(T, -10), selesai: addDays(T, 60), schoolId: ctx.otherSchool.id });
    expect((await api().get(`/api/v1/my/students/${foreign.id}/activity`).set(auth(ctx.pemohon.token))).status).toBe(404);

    const own = await ctx.participant({ nama: 'Sendiri', masuk: addDays(T, -10), selesai: addDays(T, 60) });
    env.dbis.mode = 'manual';
    const manual = await api().get(`/api/v1/my/students/${own.id}/activity`).set(auth(ctx.pemohon.token));
    expect(manual.status).toBe(200);
    expect(manual.body.data).toMatchObject({ available: false, student: { nama: 'Sendiri' } });
    expect(manual.body.data.attendance).toBeUndefined();

    env.dbis.mode = 'api';
    const down = await api().get(`/api/v1/my/students/${own.id}/activity`).set(auth(ctx.pemohon.token));
    expect(down.status).toBe(503);
    expect(down.body.error.code).toBe('DBIS_UNAVAILABLE');
  });

  it('rekap absensi satu periode cut-off bisa diunduh sebagai Excel, hanya siswa instansinya', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Andi Aktif', masuk: addDays(T, -40), selesai: addDays(T, 60) });
    await ctx.participant({ nama: 'Lain Sekolah', masuk: addDays(T, -40), selesai: addDays(T, 60), schoolId: ctx.otherSchool.id });
    const download = () => api().get('/api/v1/my/students/rekap-absensi').set(auth(ctx.pemohon.token))
      .buffer(true).parse((res, cb) => { const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); });

    const list = await api().get('/api/v1/my/students').set(auth(ctx.pemohon.token));
    expect(list.body.meta.periodeBerjalan).toMatch(/^\d{4}-\d{2}$/);
    const res = await download();
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="Rekap-absensi-\d{4}-\d{2}\.xlsx"/);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(res.body);
    const sheet = book.worksheets[0];
    const text = sheet.getSheetValues().flat().filter((v) => typeof v === 'string').join('|');
    expect(text).toContain('SMK Pemantau');
    expect(text).toContain('Andi Aktif');
    expect(text).not.toContain('Lain Sekolah');
    expect(text).toContain('Hadir');
    expect(text).toContain('Lost time (jam)');

    env.dbis.mode = 'manual';
    const manual = await api().get('/api/v1/my/students/rekap-absensi').set(auth(ctx.pemohon.token));
    expect(manual.status).toBe(409);
    expect(manual.body.error.code).toBe('DBIS_NOT_CONNECTED');
  });

  it('semua periode: sheet Ringkasan lalu satu sheet per periode sejak siswa pertama masuk, urut naik', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Andi Aktif', masuk: addDays(T, -70), selesai: addDays(T, 60) });
    await ctx.participant({ nama: 'Budi Aktif', masuk: addDays(T, -10), selesai: addDays(T, 60) });
    await ctx.participant({ nama: 'Lain Sekolah', masuk: addDays(T, -300), selesai: addDays(T, 60), schoolId: ctx.otherSchool.id });
    const list = await api().get('/api/v1/my/students').set(auth(ctx.pemohon.token));
    const { periodePertama, periodeBerjalan } = list.body.meta;
    expect(periodePertama <= periodeBerjalan).toBe(true);

    const res = await api().get('/api/v1/my/students/rekap-absensi?periode=semua').set(auth(ctx.pemohon.token))
      .buffer(true).parse((r, cb) => { const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks))); });
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('Rekap-absensi-semua.xlsx');
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(res.body);
    const names = book.worksheets.map((w) => w.name);
    expect(names[0]).toBe('Ringkasan');
    // Siswa sekolah lain yang masuk jauh lebih awal tidak menambah periode.
    const months = [];
    for (let p = periodePertama; p <= periodeBerjalan; p = p.endsWith('-12') ? `${Number(p.slice(0, 4)) + 1}-01` : `${p.slice(0, 5)}${String(Number(p.slice(5)) + 1).padStart(2, '0')}`) months.push(p);
    expect(names.length - 1).toBe(months.length);
    const summary = book.getWorksheet('Ringkasan').getSheetValues().flat().filter((v) => typeof v === 'string').join('|');
    expect(summary).toContain('semua periode');
    expect(summary).toContain('Andi Aktif');
    expect(summary).toContain('Budi Aktif');
    expect(summary).not.toContain('Lain Sekolah');
    expect(summary).toContain('Jumlah periode');
  });

  // Tanggal cut-off berbeda per perusahaan (keputusan pengguna 2026-11-16): rekap instansi dipisah per perusahaan, masing-masing
  // dengan rentang tanggalnya sendiri.
  it('rekap satu periode dipisah per perusahaan dengan rentang cut-off masing-masing', async () => {
    const ctx = await setup();
    const bmi = await companyId('bmi');
    await prisma.setting.createMany({ data: [{ key: 'cutoff_start_day', value: 21, companyId: bmi }, { key: 'cutoff_end_day', value: 20, companyId: bmi }] });
    const bmiDivision = await prisma.division.create({ data: { name: 'Produksi BMI', companyId: bmi } });
    const bmiPic = await createUser('divisi', { divisionId: bmiDivision.id, companyId: bmi });
    const bmiQuota = await prisma.placementRequest.create({
      data: { companyId: bmi, nomor: 'REQ-2099-B1', divisionId: bmiDivision.id, picUserId: bmiPic.id, jumlah: 5, jenis: 'rutin', status: 'dibuka', alasan: 'x', periodeMulai: d(addDays(T, -90)), periodeSelesai: d(addDays(T, 90)) },
    });
    await ctx.participant({ nama: 'Andi DTECH', masuk: addDays(T, -60), selesai: addDays(T, 60) });
    await ctx.participant({ nama: 'Bela BMI', masuk: addDays(T, -60), selesai: addDays(T, 60), unit: { companyId: bmi, divisionId: bmiDivision.id, requestId: bmiQuota.id } });

    const periode = T.slice(0, 7);
    const res = await api().get(`/api/v1/my/students/rekap-absensi?periode=${periode}`).set(auth(ctx.pemohon.token))
      .buffer(true).parse((r, cb) => { const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks))); });
    expect(res.status).toBe(200);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(res.body);
    expect(book.worksheets.map((w) => w.name)).toEqual(['Rekap DTECH', 'Rekap BMI']);
    const textOf = (sheet) => sheet.getSheetValues().flat().filter((v) => typeof v === 'string').join('|');
    const [dtechSheet, bmiSheet] = book.worksheets.map(textOf);
    expect(dtechSheet).toContain('Andi DTECH');
    expect(dtechSheet).not.toContain('Bela BMI');
    expect(bmiSheet).toContain('Bela BMI');
    expect(bmiSheet).not.toContain('Andi DTECH');
    // Kolom tanggal pertama: 26 bulan sebelumnya untuk DTECH, 21 untuk BMI.
    const prev = new Date(`${periode}-01T00:00:00Z`);
    prev.setUTCMonth(prev.getUTCMonth() - 1);
    const mm = String(prev.getUTCMonth() + 1).padStart(2, '0');
    expect(book.worksheets[0].getRow(4).getCell(5).value).toBe(`26/${mm}`);
    expect(book.worksheets[1].getRow(4).getCell(5).value).toBe(`21/${mm}`);
  });

  it('periode tanpa siswa PKL menjawab 404 dengan pesan, bukan file kosong', async () => {
    const ctx = await setup();
    const res = await api().get('/api/v1/my/students/rekap-absensi?periode=2020-01').set(auth(ctx.pemohon.token));
    expect(res.status).toBe(404);
    expect(res.body.message).toContain('Tidak ada siswa');
  });
});
