import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { detectPlacementAnomalies as detectRaw, findStreak } from '../src/modules/placement-changes/anomalies.service.js';
import { runWithCompany } from '../src/utils/company-context.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, companyId, createFile, createSchool, inboxOf, loginAs, resetDb } from './helpers.js';

// Absensi DBIS disimulasikan per peserta: `absen[kodePeserta]` berisi baris { tanggal, status, lokasi }.
const absen = vi.hoisted(() => ({}));
vi.mock('../src/modules/dbis/dbis.service.js', async (original) => ({
  ...await original(),
  supportsActivity: () => true,
  fetchActivity: async (participant) => ({ attendance: absen[participant.kodePeserta] ?? [], leaves: [], scores: { evaluations: [] } }),
}));

const T = today();
// Job harian berjalan per perusahaan (perCompany); di sini perusahaan DTECH.
const detectPlacementAnomalies = async (date) => runWithCompany(await companyId('dtech'), () => detectRaw(date));
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(async () => {
  await resetDb();
  for (const key of Object.keys(absen)) delete absen[key];
});

let seq = 0;
async function setup() {
  const produksi = await prisma.division.create({ data: { name: 'Assembly' } });
  const cutting = await prisma.division.create({ data: { name: 'Cutting' } });
  const bener = await prisma.workshop.create({ data: { divisionId: produksi.id, name: 'Workshop Bener' } });
  const noborejo = await prisma.workshop.create({ data: { divisionId: cutting.id, name: 'Workshop Noborejo' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool();
  const surat = await createFile('surat_pengajuan');
  const pic = await loginAs('divisi', { divisionId: produksi.id, email: 'assembly@uji.test' });
  const hrd = await loginAs('hrd');
  const quota = await prisma.placementRequest.create({ data: { nomor: 'REQ-2099-8', divisionId: produksi.id, picUserId: pic.user.id, jumlah: 9, jenis: 'rutin', status: 'dibuka', alasan: 'x' } });
  async function participant() {
    seq += 1;
    const app = await prisma.application.create({
      data: {
        noRegistrasi: `REG-2099-${seq}`, requestId: quota.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
        students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama: `Peserta ${seq}`, majorId: major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, phone: '0812', status: 'diterima' }] },
      },
      include: { students: true },
    });
    return prisma.participant.create({
      data: {
        kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, applicationStudentId: app.students[0].id, requestId: quota.id, nama: `Peserta ${seq}`, schoolId: school.id, majorId: major.id,
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(addDays(T, -60)), tanggalSelesai: d(addDays(T, 90)), divisionId: produksi.id, workshopId: bener.id, status: 'aktif',
      },
    });
  }
  return { produksi, cutting, bener, noborejo, pic, hrd, participant };
}
// Hari kerja berturut-turut berakhir di `akhir`, satu baris per hari.
const days = (akhir, n, lokasi, status = 'hadir') => Array.from({ length: n }, (_, i) => ({ tanggal: addDays(akhir, -i), status, lokasi }));

describe('deretan hari absen di lokasi lain', () => {
  const ws = { name: 'Workshop Bener', dbisId: 'LOK-BENER' };
  it('menghitung hari terbaru di lokasi yang sama sampai bertemu penempatan atau lokasi lain', () => {
    const rows = [...days('2026-11-20', 4, { nama: 'Workshop Noborejo' }), ...days('2026-11-16', 3, { id: 'LOK-BENER', nama: 'apa saja' })];
    expect(findStreak(ws, rows)).toMatchObject({ hari: 4, sejak: '2026-11-17', terakhir: '2026-11-20', lokasi: { nama: 'Workshop Noborejo' } });
    // Hari tanpa lokasi (izin, sakit) dilewati, bukan memutus deretan.
    expect(findStreak(ws, [...days('2026-11-20', 2, { nama: 'Workshop Noborejo' }), { tanggal: '2026-11-18', status: 'sakit', lokasi: null }, ...days('2026-11-17', 2, { nama: 'Workshop Noborejo' })]).hari).toBe(4);
    // Lokasi berganti memutus deretan.
    expect(findStreak(ws, [...days('2026-11-20', 2, { nama: 'Kantor Canden' }), ...days('2026-11-18', 3, { nama: 'Workshop Noborejo' })]).hari).toBe(2);
    // Hari absen terbaru di penempatannya: tidak ada deretan.
    expect(findStreak(ws, [...days('2026-11-20', 1, { nama: 'workshop bener' }), ...days('2026-11-19', 5, { nama: 'Workshop Noborejo' })])).toEqual({ kembali: true });
    // Perbantuan yang disetujui ke lokasi itu bukan anomali.
    const cover = [{ mulai: '2026-11-18', selesai: '2026-11-25', workshop: { name: 'Workshop Noborejo' } }];
    expect(findStreak(ws, days('2026-11-20', 5, { nama: 'Workshop Noborejo' }), cover)).toBeNull();
  });
});

describe('rolling koreksi dan temuan penempatan tidak sesuai absensi', () => {
  it('temuan muncul setelah 3 hari, HRD dan PIC asal diberi tahu, lalu selesai dengan rolling koreksi bertanggal mundur', async () => {
    const ctx = await setup();
    const p = await ctx.participant();
    absen[p.kodePeserta] = days(T, 2, { nama: 'Workshop Noborejo' });
    expect(await detectPlacementAnomalies(T)).toMatchObject({ diperiksa: 1, baru: 0 });
    absen[p.kodePeserta] = days(T, 4, { nama: 'Workshop Noborejo' });
    expect(await detectPlacementAnomalies(T)).toMatchObject({ baru: 1 });
    expect(await detectPlacementAnomalies(T)).toMatchObject({ baru: 0 });

    const list = await api().get('/api/v1/placement-anomalies').set(auth(ctx.hrd.token));
    expect(list.body.data).toHaveLength(1);
    const temuan = list.body.data[0];
    expect(temuan).toMatchObject({ status: 'terbuka', penempatan: 'Assembly, Workshop Bener', lokasiNama: 'Workshop Noborejo', hari: 4, sejak: addDays(T, -3), participant: { id: p.id } });
    expect((await inboxOf(ctx.hrd.user.id, 'anomali-penempatan'))[0].judul).toBe(`${p.nama} absen di Workshop Noborejo`);
    expect(await inboxOf(ctx.pic.user.id, 'anomali-penempatan')).toHaveLength(1);
    expect((await api().get('/api/v1/placement-anomalies').set(auth(ctx.pic.token))).status).toBe(403);
    // Badge Rolling dan perbantuan HRD ikut menghitung temuan terbuka.
    expect((await api().get('/api/v1/dashboard/tasks').set(auth(ctx.hrd.token))).body.data.rolling).toBe(1);

    const koreksi = (extra = {}, token = ctx.hrd.token) => api().post('/api/v1/placement-changes').set(auth(token)).send({
      participantId: p.id, jenis: 'rolling', toDivisionId: ctx.cutting.id, toWorkshopId: ctx.noborejo.id, alasan: 'Sudah dipindah atasan sejak awal minggu.',
      tanggalMulai: temuan.sejak, koreksi: true, anomaliId: temuan.id, ...extra,
    });
    expect((await koreksi({}, ctx.pic.token)).body.error.details[0].field).toBe('koreksi');
    expect((await koreksi({ tanggalMulai: addDays(T, 1) })).body.error.details[0].field).toBe('tanggalMulai');
    expect((await koreksi({ tanggalMulai: addDays(T, -61) })).body.error.details[0].field).toBe('tanggalMulai');
    const done = await koreksi();
    expect(done.status).toBe(201);
    expect(done.body.message).toBe('Rolling koreksi dicatat dan penempatan peserta sudah diubah.');
    expect(done.body.data).toMatchObject({ status: 'disetujui', koreksi: true, tanggalMulai: addDays(T, -3) });
    expect(await prisma.participant.findUnique({ where: { id: p.id } })).toMatchObject({ divisionId: ctx.cutting.id, workshopId: ctx.noborejo.id });
    expect(await prisma.placementAnomaly.findUnique({ where: { id: temuan.id } })).toMatchObject({ status: 'ditindaklanjuti', placementChangeId: done.body.data.id });
    // Koreksi tidak boleh mendahului rolling yang sudah berlaku.
    expect((await koreksi({ toDivisionId: ctx.produksi.id, toWorkshopId: ctx.bener.id, tanggalMulai: addDays(T, -5), anomaliId: undefined })).body.error.details[0].field).toBe('tanggalMulai');
    // Setelah dikoreksi, absen di Noborejo sudah sesuai penempatan.
    expect(await detectPlacementAnomalies(T)).toMatchObject({ baru: 0 });
  });

  it('temuan bisa diabaikan dengan alasan dan tidak muncul lagi untuk deretan yang sama; selesai sendiri bila kembali ke penempatan', async () => {
    const ctx = await setup();
    const p = await ctx.participant();
    const q = await ctx.participant();
    absen[p.kodePeserta] = days(T, 3, { nama: 'Kantor Canden' });
    absen[q.kodePeserta] = days(addDays(T, -1), 3, { nama: 'Kantor Canden' });
    await detectPlacementAnomalies(T);
    const [first, second] = (await api().get('/api/v1/placement-anomalies?sort=createdAt').set(auth(ctx.hrd.token))).body.data;
    expect((await api().post(`/api/v1/placement-anomalies/${first.id}/abaikan`).set(auth(ctx.hrd.token)).send({ alasan: 'x' })).status).toBe(400);
    const dismissed = await api().post(`/api/v1/placement-anomalies/${first.id}/abaikan`).set(auth(ctx.hrd.token)).send({ alasan: 'Pelatihan tiga hari di kantor.' });
    expect(dismissed.body.data).toMatchObject({ status: 'diabaikan', alasan: 'Pelatihan tiga hari di kantor.', resolver: { id: ctx.hrd.user.id } });
    expect((await api().post(`/api/v1/placement-anomalies/${first.id}/abaikan`).set(auth(ctx.hrd.token)).send({ alasan: 'Lagi lagi.' })).status).toBe(409);
    // Deretan yang sama berlanjut: tidak dibuat ulang.
    absen[first.participant.kodePeserta] = days(addDays(T, 1), 4, { nama: 'Kantor Canden' });
    expect(await detectPlacementAnomalies(addDays(T, 1))).toMatchObject({ baru: 0 });
    // Peserta kedua kembali absen di penempatannya: temuannya selesai sendiri.
    absen[second.participant.kodePeserta] = [{ tanggal: addDays(T, 1), status: 'hadir', lokasi: { nama: 'Workshop Bener' } }, ...days(addDays(T, -1), 3, { nama: 'Kantor Canden' })];
    expect(await detectPlacementAnomalies(addDays(T, 1))).toMatchObject({ selesai: 1 });
    expect((await api().get('/api/v1/placement-anomalies').set(auth(ctx.hrd.token))).body.data).toEqual([]);
  });
});
