import ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { runWithCompany } from '../src/utils/company-context.js';
import { encrypt } from '../src/utils/crypto.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, companyId, createSchool, loginAs, resetDb } from './helpers.js';

// Unduhan Excel Master Data (review klien butir 1): semua status, mengikuti filter halaman, hanya untuk HRD dan admin.
const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

let seq = 0;
async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const other = await prisma.division.create({ data: { name: 'Maintenance' } });
  const school = await createSchool({ name: 'SMK Ekspor' });
  const participant = (data) => {
    seq += 1;
    return prisma.participant.create({
      data: {
        kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, nama: `Peserta ${seq}`, schoolId: school.id, divisionId: division.id,
        tanggalMasuk: d(addDays(T, -10)), tanggalSelesai: d(addDays(T, 60)), status: 'aktif', ...data,
      },
    });
  };
  const hrd = await loginAs('hrd');
  const divisi = await loginAs('divisi', { divisionId: division.id });
  return { division, other, participant, hrd, divisi };
}

async function download(path, token) {
  const res = await api().get(path).set(auth(token)).buffer(true)
    .parse((r, cb) => { const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks))); });
  if (res.status !== 200) return { res };
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(res.body);
  const sheet = book.worksheets[0];
  const header = sheet.getRow(4).values.slice(1);
  const rows = [];
  sheet.eachRow((row, n) => { if (n > 4) rows.push(Object.fromEntries(header.map((h, i) => [h, row.values[i + 1] ?? null]))); });
  return { res, sheet, header, rows };
}

describe('unduh Excel Master Data', () => {
  it('tanpa filter memuat semua status dengan kolom lengkap; NIK dan rekening terbuka; tercatat di audit log', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Aktif Lengkap', nik: encrypt('3201010101010001'), noRekening: encrypt('0012345678'), bankName: 'BNI', phone: '081200000001', pic: 'Pak Joko' });
    await ctx.participant({ nama: 'Masih Menunggu', status: 'menunggu_data' });
    await ctx.participant({ nama: 'Sudah Mundur', status: 'mengundurkan_diri' });
    await ctx.participant({ nama: 'Dikembalikan', status: 'dikembalikan' });

    const { res, sheet, header, rows } = await download('/api/v1/participants/export', ctx.hrd.token);
    expect(res.headers['content-disposition']).toMatch(/master-data-pkl-dtech-\d{4}-\d{2}-\d{2}\.xlsx/);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(sheet.getRow(2).values[1]).toBe('4 peserta. Tanpa filter: semua status.');
    expect(header).toEqual(expect.arrayContaining(['Kode peserta', 'Nama', 'Status', 'NIK', 'No rekening', 'Sekolah/kampus', 'Divisi', 'PIC', 'Dokumen', 'Asal data']));
    expect(rows.map((r) => r.Status).sort()).toEqual(['Aktif', 'Dikembalikan', 'Mengundurkan Diri', 'Menunggu Data']);
    const lengkap = rows.find((r) => r.Nama === 'Aktif Lengkap');
    expect(lengkap).toMatchObject({ NIK: '3201010101010001', 'No rekening': '0012345678', Bank: 'BNI', 'No HP': '081200000001', PIC: 'Pak Joko' });

    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', action: 'export' } });
    expect(log).toMatchObject({ userId: ctx.hrd.user.id, newValue: { format: 'xlsx', filter: null, jumlah: 4 } });
  });

  it('mengikuti filter halaman: status, divisi, dan pencarian', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Andi Produksi' });
    await ctx.participant({ nama: 'Budi Produksi', status: 'menunggu_data' });
    await ctx.participant({ nama: 'Andi Maintenance', divisionId: ctx.other.id });

    const byStatus = await download('/api/v1/participants/export?status=aktif', ctx.hrd.token);
    expect(byStatus.rows.map((r) => r.Nama).sort()).toEqual(['Andi Maintenance', 'Andi Produksi']);
    expect(byStatus.sheet.getRow(2).values[1]).toBe('2 peserta. Filter: status Aktif.');

    const combined = await download(`/api/v1/participants/export?divisionId=${ctx.division.id}&search=andi`, ctx.hrd.token);
    expect(combined.rows.map((r) => r.Nama)).toEqual(['Andi Produksi']);
    expect(combined.sheet.getRow(2).values[1]).toBe('1 peserta. Filter: divisi Produksi, pencarian "andi".');
  });

  it('urut naik: tanggal masuk terlama dulu, lalu nama A sampai Z', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Citra', tanggalMasuk: d(addDays(T, 5)) });
    await ctx.participant({ nama: 'Zaki', tanggalMasuk: d(addDays(T, -20)) });
    await ctx.participant({ nama: 'Bayu', tanggalMasuk: d(addDays(T, 5)) });
    await ctx.participant({ nama: 'Ayu', tanggalMasuk: d(addDays(T, 5)) });
    const { rows } = await download('/api/v1/participants/export', ctx.hrd.token);
    expect(rows.map((r) => [r.No, r.Nama])).toEqual([[1, 'Zaki'], [2, 'Ayu'], [3, 'Bayu'], [4, 'Citra']]);
  });

  it('filter rentang tanggal masuk, asal data, workshop, dan jurusan ikut ke daftar dan ekspor', async () => {
    const ctx = await setup();
    const workshop = await prisma.workshop.create({ data: { divisionId: ctx.division.id, name: 'WS Perakitan' } });
    const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
    await ctx.participant({ nama: 'Impor November', importedAt: new Date(), tanggalMasuk: d('2026-11-02'), workshopId: workshop.id, majorId: major.id });
    await ctx.participant({ nama: 'Pengajuan November', tanggalMasuk: d('2026-11-20') });
    await ctx.participant({ nama: 'Impor Desember', importedAt: new Date(), tanggalMasuk: d('2026-12-01') });

    const november = '/api/v1/participants?masukDari=2026-11-01&masukSampai=2026-11-30';
    expect((await api().get(november).set(auth(ctx.hrd.token))).body.data.map((p) => p.nama).sort()).toEqual(['Impor November', 'Pengajuan November']);
    expect((await api().get('/api/v1/participants?asal=impor').set(auth(ctx.hrd.token))).body.data.map((p) => p.nama).sort()).toEqual(['Impor Desember', 'Impor November']);
    expect((await api().get('/api/v1/participants?asal=pengajuan').set(auth(ctx.hrd.token))).body.data.map((p) => p.nama)).toEqual(['Pengajuan November']);

    // Isi satu angkatan (tanggal persis) tetap dibatasi tanggalnya walau rentang masuk ikut dikirim.
    const cohort = await api().get('/api/v1/participants?masukDari=2026-11-01&masukSampai=2026-11-30&tanggalMasuk=2026-11-02').set(auth(ctx.hrd.token));
    expect(cohort.body.data.map((p) => p.nama)).toEqual(['Impor November']);

    const filtered = await download(`/api/v1/participants/export?masukDari=2026-11-01&masukSampai=2026-11-30&asal=impor&workshopId=${workshop.id}&majorId=${major.id}`, ctx.hrd.token);
    expect(filtered.rows.map((r) => r.Nama)).toEqual(['Impor November']);
    expect(filtered.sheet.getRow(2).values[1]).toBe('1 peserta. Filter: workshop WS Perakitan, jurusan Teknik Mesin, masuk 1 November 2026 sampai 30 November 2026, data impor sheet.');
  });

  it('filter area workshop memakai nama, mencakup workshop bernama sama di semua divisi', async () => {
    const ctx = await setup();
    const other = await prisma.division.create({ data: { name: 'BENDING' } });
    const benerA = await prisma.workshop.create({ data: { divisionId: ctx.division.id, name: 'WORKSHOP BENER' } });
    const benerB = await prisma.workshop.create({ data: { divisionId: other.id, name: 'WORKSHOP BENER' } });
    const noborejo = await prisma.workshop.create({ data: { divisionId: ctx.division.id, name: 'WORKSHOP NOBOREJO' } });
    await ctx.participant({ nama: 'Bener Satu', workshopId: benerA.id });
    await ctx.participant({ nama: 'Bener Dua', divisionId: other.id, workshopId: benerB.id });
    await ctx.participant({ nama: 'Noborejo', workshopId: noborejo.id });
    await ctx.participant({ nama: 'Tanpa workshop' });

    const names = async (q) => (await api().get(`/api/v1/participants?${q}`).set(auth(ctx.hrd.token))).body.data.map((p) => p.nama).sort();
    expect(await names('area=workshop%20bener')).toEqual(['Bener Dua', 'Bener Satu']);
    expect(await names(`area=WORKSHOP%20BENER&divisionId=${other.id}`)).toEqual(['Bener Dua']);
    const filtered = await download('/api/v1/participants/export?area=WORKSHOP%20BENER', ctx.hrd.token);
    expect(filtered.rows.map((r) => r.Nama).sort()).toEqual(['Bener Dua', 'Bener Satu']);
    expect(filtered.sheet.getRow(2).values[1]).toBe('2 peserta. Filter: area WORKSHOP BENER.');
  });

  it('hanya HRD dan admin; HRD hanya mendapat peserta perusahaannya', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Peserta DTECH' });
    const bmi = await companyId('bmi');
    await runWithCompany(bmi, async () => {
      const division = await prisma.division.create({ data: { name: 'PRODUKSI' } });
      const school = await createSchool({ name: 'SMK BMI' });
      await prisma.participant.create({
        data: { kodePeserta: 'PKL-2099-9999', nama: 'Peserta BMI', schoolId: school.id, divisionId: division.id, tanggalMasuk: d(T), tanggalSelesai: d(addDays(T, 30)), status: 'aktif' },
      });
    });
    expect((await api().get('/api/v1/participants/export').set(auth(ctx.divisi.token))).status).toBe(403);
    expect((await download('/api/v1/participants/export', ctx.hrd.token)).rows.map((r) => r.Nama)).toEqual(['Peserta DTECH']);
    const hrdBmi = await loginAs('hrd', { companyId: bmi });
    const forBmi = await download('/api/v1/participants/export', hrdBmi.token);
    expect(forBmi.rows.map((r) => r.Nama)).toEqual(['Peserta BMI']);
    expect(forBmi.res.headers['content-disposition']).toMatch(/master-data-pkl-bmi-/);
  });
});
