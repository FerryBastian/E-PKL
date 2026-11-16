import ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { encrypt } from '../src/utils/crypto.js';
import { addDays, today } from '../src/utils/dates.js';
import { scheduledMinutes } from '../src/utils/worktime.js';
import { api, auth, companyId, createFile, createSchool, createUser, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

let seq = 0;
async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const other = await prisma.division.create({ data: { name: 'Maintenance' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool({ name: 'SMK Rekap' });
  const otherSchool = await createSchool({ name: 'SMK Lain' });
  const pic = await createUser('divisi', { divisionId: division.id });
  const surat = await createFile('surat_pengajuan');
  const quota = await prisma.placementRequest.create({ data: { nomor: 'REQ-2099-8', divisionId: division.id, picUserId: pic.id, jumlah: 9, jenis: 'rutin', status: 'dibuka', alasan: 'x' } });
  async function participant({ masuk, selesai, status = 'aktif', divisionId = division.id, schoolId = school.id, nama }) {
    seq += 1;
    const app = await prisma.application.create({
      data: {
        noRegistrasi: `REG-2099-${seq}`, requestId: quota.id, schoolId, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
        students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama, majorId: major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, phone: '0812', status: 'diterima' }] },
      },
      include: { students: true },
    });
    return prisma.participant.create({
      data: {
        kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, applicationStudentId: app.students[0].id, requestId: quota.id, nama, schoolId, majorId: major.id,
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(masuk), tanggalSelesai: d(selesai), divisionId, status,
      },
    });
  }
  return {
    division, other, otherSchool, participant,
    hrd: await loginAs('hrd'), divisi: await loginAs('divisi', { divisionId: division.id }), pemohon: await loginAs('pemohon', { schoolId: school.id }),
  };
}
// Periode cut-off yang sudah berakhir: dua bulan lalu (26 tiga bulan lalu sampai 25 dua bulan lalu).
const pastPeriode = () => {
  const date = new Date(`${T.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - 2);
  return date.toISOString().slice(0, 7);
};

describe('rekap absensi dan worktime per periode cut-off (workflow bagian 8–10)', () => {
  it('periode 26–25, kode per tanggal, worktime terjadwal, total = worktime − lost time; Divisi hanya divisinya', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Andi', masuk: addDays(T, -200), selesai: addDays(T, 60) });
    await ctx.participant({ nama: 'Bima', masuk: addDays(T, -200), selesai: addDays(T, 60), divisionId: ctx.other.id });
    const periode = pastPeriode();
    const res = await api().get(`/api/v1/attendance/recap?periode=${periode}`).set(auth(ctx.hrd.token));
    expect(res.status).toBe(200);
    const { data } = res.body;
    expect(data.dari.slice(8)).toBe('26');
    expect(data.sampai).toBe(`${periode}-25`);
    expect(data.dates[0]).toBe(data.dari);
    expect(data.items.map((r) => r.nama)).toEqual(['Andi', 'Bima']);
    const row = data.items[0];
    expect(row.worktimeMenit).toBe(scheduledMinutes(data.dari, data.sampai));
    expect(row.totalMenit).toBe(row.worktimeMenit - row.lostTimeMenit);
    const sunday = data.dates.find((x) => new Date(`${x}T00:00:00Z`).getUTCDay() === 0);
    expect(row.days[sunday]).toBe('libur');
    expect(Object.values(row.days).every((c) => ['hadir', 'terlambat', 'pulang_awal', 'sakit', 'izin', 'kegiatan_sekolah', 'alfa', 'libur'].includes(c))).toBe(true);
    expect(data.bisaDivalidasi).toBe(true);

    const mine = await api().get(`/api/v1/attendance/recap?periode=${periode}`).set(auth(ctx.divisi.token));
    expect(mine.body.data.items.map((r) => r.nama)).toEqual(['Andi']);
    expect((await api().post(`/api/v1/attendance/recap/${periode}/validate`).set(auth(ctx.divisi.token))).status).toBe(403);
  });

  it('HRD memvalidasi periode yang sudah berakhir; periode berjalan ditolak; total tersimpan dan tercatat di audit', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Andi', masuk: addDays(T, -200), selesai: addDays(T, 60) });
    const periode = pastPeriode();
    const ok = await api().post(`/api/v1/attendance/recap/${periode}/validate`).set(auth(ctx.hrd.token));
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ periode, peserta: 1 });
    const saved = await prisma.worktimeValidation.findFirst({ where: { periode } });
    expect(saved.totals[0]).toMatchObject({ nama: 'Andi' });
    expect(saved.totals[0].totalMenit).toBe(saved.totals[0].worktimeMenit - saved.totals[0].lostTimeMenit);
    const recap = await api().get(`/api/v1/attendance/recap?periode=${periode}`).set(auth(ctx.hrd.token));
    expect(recap.body.data.validation.validator.id).toBe(ctx.hrd.user.id);
    expect(await prisma.auditLog.count({ where: { entity: 'worktime_validations' } })).toBe(1);

    // Antrean beranda: periode yang sudah divalidasi tidak lagi menunggu.
    const pending = await api().get('/api/v1/attendance/pending-validations').set(auth(ctx.hrd.token));
    expect(pending.body.data.map((x) => x.periode)).not.toContain(periode);
    expect(pending.body.data.length).toBe(2);

    const future = new Date(`${T.slice(0, 7)}-01T00:00:00Z`);
    future.setUTCMonth(future.getUTCMonth() + 1);
    expect((await api().post(`/api/v1/attendance/recap/${future.toISOString().slice(0, 7)}/validate`).set(auth(ctx.hrd.token))).status).toBe(409);
  });

  it('instansi tidak membuka rekap, validasi, maupun detail staf; absensi siswanya ada di Monitoring siswa', async () => {
    const ctx = await setup();
    const periode = '2026-10';
    expect((await api().get(`/api/v1/attendance/recap?periode=${periode}`).set(auth(ctx.pemohon.token))).status).toBe(403);
    expect((await api().post(`/api/v1/attendance/recap/${periode}/validate`).set(auth(ctx.pemohon.token))).status).toBe(403);
    expect((await api().get('/api/v1/attendance/pending-validations').set(auth(ctx.pemohon.token))).status).toBe(403);
    expect((await api().get('/api/v1/attendance/participants/1').set(auth(ctx.pemohon.token))).status).toBe(403);
  });

  it('detail absensi peserta untuk staf mengikuti cakupan divisi', async () => {
    const ctx = await setup();
    const mine = await ctx.participant({ nama: 'Andi', masuk: addDays(T, -40), selesai: addDays(T, 60) });
    const foreign = await ctx.participant({ nama: 'Bima', masuk: addDays(T, -40), selesai: addDays(T, 60), divisionId: ctx.other.id });
    expect((await api().get(`/api/v1/attendance/participants/${mine.id}`).set(auth(ctx.divisi.token))).body.data).toMatchObject({ available: true, student: { nama: 'Andi' } });
    expect((await api().get(`/api/v1/attendance/participants/${foreign.id}`).set(auth(ctx.divisi.token))).status).toBe(404);
    expect((await api().get(`/api/v1/attendance/participants/${foreign.id}`).set(auth(ctx.hrd.token))).status).toBe(200);
  });
});

// Butir 16 review klien: uang saku = (total worktime peserta / worktime periode) x uang saku maksimal, tanpa pembulatan
// selain ke sen. Nominal hanya untuk HRD dan admin; berkas Excel untuk Tutup Buku DBIS setelah periode divalidasi.
describe('uang saku per periode cut-off', () => {
  const sen = (total, periode, maks) => Math.round((total * maks * 100) / periode) / 100;
  const binary = (res, cb) => { const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); };

  it('rekap HRD memuat uang saku per peserta, proporsional untuk yang masuk di tengah periode; Divisi tanpa nominal', async () => {
    const ctx = await setup();
    const periode = pastPeriode();
    await ctx.participant({ nama: 'Andi', masuk: addDays(T, -200), selesai: addDays(T, 60) });
    await ctx.participant({ nama: 'Citra', masuk: addDays(`${periode}-25`, -9), selesai: addDays(T, 60) });
    const res = await api().get(`/api/v1/attendance/recap?periode=${periode}`).set(auth(ctx.hrd.token));
    const { data } = res.body;
    const periodeMenit = scheduledMinutes(data.dari, data.sampai);
    expect(data.uangSaku).toEqual({ maksimal: 600000, worktimePeriodeMenit: periodeMenit });
    const [andi, citra] = data.items;
    expect(andi.uangSaku).toBe(sen(andi.totalMenit, periodeMenit, 600000));
    expect(citra.worktimeMenit).toBeLessThan(periodeMenit);
    expect(citra.uangSaku).toBe(sen(citra.totalMenit, periodeMenit, 600000));
    expect(citra.uangSaku).toBeLessThan(andi.uangSaku);
    expect(andi.butuhUangSaku).toBeNull();

    const mine = (await api().get(`/api/v1/attendance/recap?periode=${periode}`).set(auth(ctx.divisi.token))).body.data;
    expect(mine.uangSaku).toBeUndefined();
    expect(mine.items[0]).not.toHaveProperty('uangSaku');
    expect(mine.items[0]).not.toHaveProperty('butuhUangSaku');
  });

  it('nominal maksimal diambil dari Pengaturan, dan validasi menyimpan uang saku setiap peserta', async () => {
    const ctx = await setup();
    await prisma.setting.create({ data: { key: 'uang_saku_maksimal', value: 500000, companyId: await companyId('dtech') } });
    await ctx.participant({ nama: 'Andi', masuk: addDays(T, -200), selesai: addDays(T, 60) });
    const periode = pastPeriode();
    await api().post(`/api/v1/attendance/recap/${periode}/validate`).set(auth(ctx.hrd.token)).expect(200);
    const saved = await prisma.worktimeValidation.findFirst({ where: { periode } });
    const periodeMenit = scheduledMinutes(saved.dari.toISOString().slice(0, 10), saved.sampai.toISOString().slice(0, 10));
    expect(saved.totals[0]).toMatchObject({ worktimePeriodeMenit: periodeMenit, uangSakuMaksimal: 500000 });
    expect(saved.totals[0].uangSaku).toBe(sen(saved.totals[0].totalMenit, periodeMenit, 500000));
  });

  it('Excel uang saku: hanya setelah validasi, berisi rekening terdekripsi dan nominal tersimpan; hanya HRD dan admin', async () => {
    const ctx = await setup();
    const andi = await ctx.participant({ nama: 'Andi', masuk: addDays(T, -200), selesai: addDays(T, 60) });
    await prisma.participant.update({ where: { id: andi.id }, data: { bankName: 'BRI', noRekening: encrypt('0012345678901'), namaPemilikRekening: 'Andi', butuhUangSaku: false } });
    const periode = pastPeriode();
    const url = `/api/v1/attendance/recap/${periode}/uang-saku`;
    expect((await api().get(url).set(auth(ctx.hrd.token))).status).toBe(409);
    await api().post(`/api/v1/attendance/recap/${periode}/validate`).set(auth(ctx.hrd.token)).expect(200);
    expect((await api().get(url).set(auth(ctx.divisi.token))).status).toBe(403);
    expect((await api().get(url).set(auth(ctx.pemohon.token))).status).toBe(403);

    const file = await api().get(url).set(auth(ctx.hrd.token)).buffer(true).parse(binary);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toContain('spreadsheetml');
    expect(file.headers['content-disposition']).toContain(`Uang-saku-${periode}.xlsx`);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(file.body);
    const sheet = book.worksheets[0];
    const header = sheet.getRow(5).values.slice(1);
    expect(header).toEqual(['No', 'Kode peserta', 'Nama', 'Asal sekolah', 'Divisi', 'Bank', 'No rekening', 'Nama pemilik rekening',
      'Worktime (jam)', 'Lost time (jam)', 'Total worktime (jam)', 'Worktime periode (jam)', 'Uang saku (Rp)', 'Pilihan di surat pernyataan']);
    const saved = (await prisma.worktimeValidation.findFirst({ where: { periode } })).totals[0];
    const row = sheet.getRow(6).values.slice(1);
    expect(row.slice(0, 8)).toEqual([1, andi.kodePeserta, 'Andi', 'SMK Rekap', 'Produksi', 'BRI', '0012345678901', 'Andi']);
    expect(row[12]).toBe(saved.uangSaku);
    expect(row[13]).toBe('Tidak membutuhkan');
    expect(sheet.getRow(7).values.slice(1).at(-1)).toBe(saved.uangSaku);
    expect(await prisma.auditLog.count({ where: { entity: 'worktime_validations', action: 'unduh_uang_saku' } })).toBe(1);
  });
});
