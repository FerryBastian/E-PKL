import ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { runWithCompany } from '../src/utils/company-context.js';
import { encrypt } from '../src/utils/crypto.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, companyId, createFile, createSchool, loginAs, resetDb } from './helpers.js';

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

  it('Data Diri PKL: kolom sheet data diri dengan NIK dan rekening tersamar; Divisi ditolak', async () => {
    const ctx = await setup();
    const p = await ctx.participant({
      nama: 'Data Lengkap', nik: encrypt('3201010101010001'), noRekening: encrypt('675501013354502'), bankName: 'BRI', namaPemilikRekening: 'AKMALUL',
      namaKtp: 'Akmalul Khuluq', phone: '085280414174', email: 'akmal@uji.test', nisnNim: '0091234567', alamat: 'Jl. Merbabu 1', phoneWali: '081200000002', statusBpjs: 'DTECH',
    });
    await prisma.participantDocument.create({ data: { participantId: p.id, type: 'ktp', status: 'terverifikasi', fileId: (await createFile('dokumen_peserta')).id } });
    const res = await api().get('/api/v1/participants/data-diri?search=Data%20Lengkap').set(auth(ctx.hrd.token));
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({
      nama: 'Data Lengkap', nik: '•••• 0001', noRekening: '•••• 4502', bankName: 'BRI', namaPemilikRekening: 'AKMALUL', namaKtp: 'Akmalul Khuluq',
      phone: '085280414174', email: 'akmal@uji.test', nisnNim: '0091234567', alamat: 'Jl. Merbabu 1', phoneWali: '081200000002', statusBpjs: 'DTECH',
      documents: [{ type: 'ktp', status: 'terverifikasi' }],
    });
    expect(JSON.stringify(res.body)).not.toContain('3201010101010001');
    expect(res.body.meta.statusCounts).toBeDefined();
    expect((await api().get('/api/v1/participants/data-diri').set(auth(ctx.divisi.token))).status).toBe(403);
  });

  it('Keterangan: HRD mengisi dan mengosongkan; tampil di daftar dan Excel; tercatat di audit log', async () => {
    const ctx = await setup();
    const p = await ctx.participant({ nama: 'Berketerangan' });
    const patch = (keterangan) => api().patch(`/api/v1/participants/${p.id}`).set(auth(ctx.hrd.token)).send({ keterangan });
    expect((await patch('  Perbantuan ke elektro BMI ')).status).toBe(200);
    const list = await api().get('/api/v1/participants?search=Berketerangan').set(auth(ctx.hrd.token));
    expect(list.body.data[0].keterangan).toBe('Perbantuan ke elektro BMI');
    const { rows } = await download('/api/v1/participants/export?search=Berketerangan', ctx.hrd.token);
    expect(rows[0].Keterangan).toBe('Perbantuan ke elektro BMI');
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: p.id, action: 'update' } });
    expect(log.newValue).toEqual({ keterangan: 'Perbantuan ke elektro BMI' });
    await patch('');
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).keterangan).toBeNull();
    expect((await api().patch(`/api/v1/participants/${p.id}`).set(auth(ctx.divisi.token)).send({ keterangan: 'x' })).status).toBe(403);
  });

  // Koreksi klien 2026-11-11: PKL Berjalan berisi peserta tab PKL Berjalan di sheet (Aktif dan Siap Mulai), bukan semua status.
  it('PKL Berjalan (lingkup=berjalan): hanya Aktif dan Siap Mulai; tab status; Excel berkolom tab PKL Berjalan sheet', async () => {
    const ctx = await setup();
    const aktif = await ctx.participant({ nama: 'Berjalan Aktif', pic: 'Wisnu', keterangan: 'Perbantuan ke inventory PF' });
    await ctx.participant({ nama: 'Berjalan Siap', status: 'siap_mulai', tanggalMasuk: d(addDays(T, 5)) });
    await ctx.participant({ nama: 'Bukan Menunggu', status: 'menunggu_data' });
    await ctx.participant({ nama: 'Bukan Selesai', status: 'selesai' });
    await prisma.participantEvaluation.create({
      data: { participantId: aktif.id, aspek: [], nilaiAkhir: 85, status: 'siap_diunduh', evaluatedBy: ctx.divisi.user.id, evaluatedAt: new Date() },
    });

    const list = await api().get('/api/v1/participants?lingkup=berjalan').set(auth(ctx.hrd.token));
    expect(list.body.data.map((p) => p.nama).sort()).toEqual(['Berjalan Aktif', 'Berjalan Siap']);
    expect(list.body.meta.statusCounts).toEqual({ aktif: 1, siap_mulai: 1 });
    expect(list.body.data.find((p) => p.nama === 'Berjalan Aktif').statusSertifikat).toBe('siap_diunduh');
    expect(list.body.data.find((p) => p.nama === 'Berjalan Siap').statusSertifikat).toBeNull();
    // Status di luar PKL Berjalan tidak bocor lewat tab status.
    const selesai = await api().get('/api/v1/participants?lingkup=berjalan&status=selesai').set(auth(ctx.hrd.token));
    expect(selesai.body.data).toEqual([]);
    // Tanpa lingkup (Data Diri, Excel lengkap) tetap semua status.
    expect((await api().get('/api/v1/participants').set(auth(ctx.hrd.token))).body.data).toHaveLength(4);

    const { res, sheet, header, rows } = await download('/api/v1/participants/export?lingkup=berjalan', ctx.hrd.token);
    expect(res.headers['content-disposition']).toMatch(/pkl-berjalan-dtech-\d{4}-\d{2}-\d{2}\.xlsx/);
    expect(sheet.name).toBe('PKL Berjalan');
    expect(sheet.getRow(2).values[1]).toBe('2 peserta. Filter: status Aktif dan Siap Mulai.');
    expect(header).toEqual(['No', 'Nama', 'Asal sekolah', 'Mulai magang', 'Selesai magang', 'Area workshop', 'Divisi', 'Keterangan', 'Sertifikat', 'Jurusan', 'PIC']);
    const row = rows.find((r) => r.Nama === 'Berjalan Aktif');
    expect(row).toMatchObject({ 'Asal sekolah': 'SMK Ekspor', Divisi: 'Produksi', Keterangan: 'Perbantuan ke inventory PF', Sertifikat: 'Siap Diunduh', PIC: 'Wisnu' });
    expect(rows.find((r) => r.Nama === 'Berjalan Siap').Sertifikat).toBe('Belum Dinilai');
  });

  it('unduhan per kategori Data Diri: kolom dasar dan kolom kategori; BPJS bertanggal DD-MM-YYYY dan HP diawali 08', async () => {
    const ctx = await setup();
    const workshop = await prisma.workshop.create({ data: { divisionId: ctx.division.id, name: 'WORKSHOP BENER' } });
    await ctx.participant({
      nama: 'Kategori', workshopId: workshop.id, nik: encrypt('3201010101010001'), noRekening: encrypt('675501013354502'), bankName: 'BRI',
      namaPemilikRekening: 'IBU KATEGORI', hubunganPemilik: 'orang_tua', butuhUangSaku: true, namaKtp: 'Kategori KTP', tanggalLahir: d('2009-07-05'),
      phone: '81572131096', email: 'kat@uji.test', statusBpjs: 'DTECH', nisnNim: '0091234567', tempatLahir: 'Salatiga', alamat: 'Jl. Merbabu 1', phoneWali: '081200000002',
    });
    const base = ['No', 'Nama', 'Asal sekolah', 'Mulai', 'Selesai', 'Area workshop', 'Divisi'];
    const get = (kategori) => download(`/api/v1/participants/export?kategori=${kategori}&search=Kategori`, ctx.hrd.token);

    const uang = await get('uang-saku');
    expect(uang.sheet.getRow(4).values.slice(1)).toEqual([...base, 'No rekening', 'Bank', 'A.n']);
    expect(uang.rows[0]).toMatchObject({ Nama: 'Kategori', 'Area workshop': 'WORKSHOP BENER', 'No rekening': '675501013354502', Bank: 'BRI', 'A.n': 'IBU KATEGORI' });
    expect(uang.sheet.getRow(1).values[1]).toMatch(/^Data Diri PKL: Uang saku/);
    expect(uang.res.headers['content-disposition']).toMatch(/data-diri-pkl-uang-saku-/);

    const bpjs = await get('bpjs');
    expect(bpjs.sheet.getRow(4).values.slice(1)).toEqual([...base, 'NIK', 'Nama (sesuai KTP/KK)', 'Tanggal lahir', 'Nomor HP', 'Email']);
    expect(bpjs.rows[0]).toMatchObject({ NIK: '3201010101010001', 'Tanggal lahir': '05-07-2009', 'Nomor HP': '081572131096' });

    const sertifikat = await get('sertifikat');
    expect(sertifikat.sheet.getRow(4).values.slice(1)).toEqual([...base, 'NISN', 'Tanggal lahir']);
    expect(sertifikat.rows[0]).toMatchObject({ NISN: '0091234567', 'Tanggal lahir': '05-07-2009' });

    const dokumen = await get('dokumen');
    expect(dokumen.sheet.getRow(4).values.slice(1)).toEqual([...base, 'Kartu pelajar', 'Kartu keluarga (KK)', 'KTP', 'BPJS Ketenagakerjaan', 'Alamat', 'Nomor HP ortu']);
    expect(dokumen.rows[0]).toMatchObject({ KTP: 'belum', Alamat: 'Jl. Merbabu 1', 'Nomor HP ortu': '081200000002' });

    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', action: 'export' }, orderBy: { id: 'desc' } });
    expect(log.newValue).toMatchObject({ kategori: 'dokumen', jumlah: 1 });

    // Semua data diri sekaligus (2026-11-13): satu sheet berisi semua kolom.
    const semua = await get('semua');
    expect(semua.sheet.name).toBe('Semua data');
    expect(semua.sheet.getRow(1).values[1]).toMatch(/^Data Diri PKL: Semua data/);
    expect(semua.rows[0]).toMatchObject({
      Nama: 'Kategori', NIK: '3201010101010001', 'NISN/NIM': '0091234567', 'No rekening': '675501013354502', Alamat: 'Jl. Merbabu 1', 'No HP wali': '081200000002',
    });
    expect(semua.res.headers['content-disposition']).toMatch(/data-diri-pkl-semua-/);
    expect((await prisma.auditLog.findFirst({ where: { entity: 'participants', action: 'export' }, orderBy: { id: 'desc' } })).newValue).toMatchObject({ kategori: 'semua' });
    expect((await api().get('/api/v1/participants/export?kategori=lain').set(auth(ctx.hrd.token))).status).toBe(400);
  });

  it('HRD melengkapi data diri sheet: NIK dan rekening terenkripsi, audit tersamar, isian salah ditolak, kosong menghapus', async () => {
    const ctx = await setup();
    const p = await ctx.participant({ nama: 'Data Kosong' });
    const patch = (body, token = ctx.hrd.token) => api().patch(`/api/v1/participants/${p.id}`).set(auth(token)).send(body);
    const res = await patch({
      nik: '3201010101010001', namaKtp: 'Data Kosong KTP', email: 'Kosong@Uji.Test', nisnNim: '0091234567',
      noRekening: '675501013354502', bankName: 'BRI', namaPemilikRekening: 'IBU KOSONG', tanggalLahir: '2009-07-05', phone: '085280414174',
      alamat: 'Jl. Merbabu 1, Salatiga', phoneWali: '081200000002',
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ nik: '3201010101010001', noRekening: '675501013354502', email: 'kosong@uji.test', nisnNim: '0091234567', bankName: 'BRI' });
    const row = await prisma.participant.findUnique({ where: { id: p.id } });
    expect(row.nik).not.toBe('3201010101010001');
    expect(row.noRekening).not.toBe('675501013354502');
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: p.id, action: 'update' }, orderBy: { id: 'desc' } });
    expect(log.newValue).toMatchObject({ nik: '•••• 0001', noRekening: '•••• 4502', email: 'kosong@uji.test' });
    expect(JSON.stringify(log)).not.toContain('3201010101010001');

    const bad = await patch({ nik: '1234', noRekening: '12-34' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.map((d) => d.field).sort()).toEqual(['nik', 'noRekening']);

    expect((await patch({ nik: '', email: '' })).status).toBe(200);
    const cleared = await prisma.participant.findUnique({ where: { id: p.id } });
    expect([cleared.nik, cleared.email]).toEqual([null, null]);
    const clearLog = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: p.id, action: 'update' }, orderBy: { id: 'desc' } });
    expect(clearLog.oldValue).toMatchObject({ nik: '•••• 0001' });
    expect((await patch({ nik: '3201010101010001' }, ctx.divisi.token)).status).toBe(403);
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
