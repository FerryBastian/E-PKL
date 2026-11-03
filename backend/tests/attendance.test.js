import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { scheduledMinutes } from '../src/utils/worktime.js';
import { api, auth, createFile, createSchool, createUser, loginAs, resetDb } from './helpers.js';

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
    const saved = await prisma.worktimeValidation.findUnique({ where: { periode } });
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

  it('instansi melihat rekap siswanya saja, tanpa status validasi, filter divisi, maupun akses validasi dan detail staf', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Andi', masuk: addDays(T, -200), selesai: addDays(T, 60) });
    await ctx.participant({ nama: 'Bima', masuk: addDays(T, -200), selesai: addDays(T, 60), divisionId: ctx.other.id });
    const foreign = await ctx.participant({ nama: 'Citra', masuk: addDays(T, -200), selesai: addDays(T, 60), schoolId: ctx.otherSchool.id });
    const periode = pastPeriode();
    expect((await api().post(`/api/v1/attendance/recap/${periode}/validate`).set(auth(ctx.hrd.token))).status).toBe(200);

    const res = await api().get(`/api/v1/attendance/recap?periode=${periode}&divisionId=${ctx.other.id}`).set(auth(ctx.pemohon.token));
    expect(res.status).toBe(200);
    expect(res.body.data.items.map((r) => r.nama)).toEqual(['Andi', 'Bima']);
    expect(res.body.data.items[0].days).toBeTypeOf('object');
    expect(res.body.data.validation).toBeNull();

    expect((await api().post(`/api/v1/attendance/recap/${periode}/validate`).set(auth(ctx.pemohon.token))).status).toBe(403);
    expect((await api().get('/api/v1/attendance/pending-validations').set(auth(ctx.pemohon.token))).status).toBe(403);
    expect((await api().get(`/api/v1/attendance/participants/${foreign.id}`).set(auth(ctx.pemohon.token))).status).toBe(403);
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
