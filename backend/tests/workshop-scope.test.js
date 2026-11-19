import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createSchool, loginAs, resetDb } from './helpers.js';

// PIC Divisi yang terikat workshop hanya melihat dan mengurus workshop serta divisinya sendiri (keputusan pengguna
// 2026-11-14). PIC tanpa workshop tetap melihat seluruh divisi, dan HRD melihat semuanya.
const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

let seq = 0;
async function setup() {
  const produksi = await prisma.division.create({ data: { name: 'Produksi' } });
  const maintenance = await prisma.division.create({ data: { name: 'Maintenance' } });
  const wsA = await prisma.workshop.create({ data: { divisionId: produksi.id, name: 'WS Perakitan' } });
  const wsB = await prisma.workshop.create({ data: { divisionId: produksi.id, name: 'WS Las' } });
  const wsM = await prisma.workshop.create({ data: { divisionId: maintenance.id, name: 'WS Mekanik' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool();
  const surat = await createFile('surat_pengajuan');
  const picA = await loginAs('divisi', { divisionId: produksi.id, workshopId: wsA.id, email: 'pic-a@uji.test' });
  const picB = await loginAs('divisi', { divisionId: produksi.id, workshopId: wsB.id, email: 'pic-b@uji.test' });
  const picDivisi = await loginAs('divisi', { divisionId: produksi.id, email: 'pic-divisi@uji.test' });
  const picM = await loginAs('divisi', { divisionId: maintenance.id, workshopId: wsM.id, email: 'pic-m@uji.test' });
  const hrd = await loginAs('hrd');
  const quota = await prisma.placementRequest.create({ data: { nomor: 'REQ-2099-1', divisionId: produksi.id, picUserId: picDivisi.user.id, jumlah: 9, jenis: 'rutin', status: 'dibuka', alasan: 'x' } });

  async function participant(divisionId, workshopId, { selesai = addDays(T, 120), status = 'aktif' } = {}) {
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
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(addDays(T, -30)), tanggalSelesai: d(selesai), divisionId, workshopId, status,
      },
    });
  }
  return { produksi, maintenance, wsA, wsB, wsM, picA, picB, picDivisi, picM, hrd, participant, quota };
}

const get = (url, who) => api().get(url).set(auth(who.token));
const ids = (res) => res.body.data.map((x) => x.id).sort((a, b) => a - b);

describe('peserta', () => {
  it('PIC workshop hanya melihat peserta workshopnya; PIC divisi dan HRD melihat lebih luas', async () => {
    const ctx = await setup();
    const a = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const b = await ctx.participant(ctx.produksi.id, ctx.wsB.id);
    const tanpa = await ctx.participant(ctx.produksi.id, null);
    const lain = await ctx.participant(ctx.maintenance.id, ctx.wsM.id);

    expect(ids(await get('/api/v1/participants', ctx.picA))).toEqual([a.id]);
    expect(ids(await get('/api/v1/participants', ctx.picB))).toEqual([b.id]);
    expect(ids(await get('/api/v1/participants', ctx.picDivisi))).toEqual([a.id, b.id, tanpa.id]);
    expect(ids(await get('/api/v1/participants', ctx.hrd))).toEqual([a.id, b.id, tanpa.id, lain.id]);
  });

  it('detail peserta workshop lain tidak ditemukan, dan jumlah per tahap hanya workshopnya', async () => {
    const ctx = await setup();
    const a = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const b = await ctx.participant(ctx.produksi.id, ctx.wsB.id);
    await ctx.participant(ctx.produksi.id, ctx.wsB.id);

    expect((await get(`/api/v1/participants/${a.id}`, ctx.picA)).status).toBe(200);
    expect((await get(`/api/v1/participants/${b.id}`, ctx.picA)).status).toBe(404);
    expect((await get(`/api/v1/participants/${b.id}`, ctx.picDivisi)).status).toBe(200);
    const stages = await get('/api/v1/participants/stages', ctx.picA);
    expect(stages.body.data.berjalan).toBe(1);
    expect((await get('/api/v1/participants/stages', ctx.picB)).body.data.berjalan).toBe(2);
    expect((await get('/api/v1/participants/stages', ctx.picDivisi)).body.data.berjalan).toBe(3);
  });
});

describe('kebutuhan PKL', () => {
  const makeRequest = (ctx, workshopId) => prisma.placementRequest.create({
    data: { divisionId: ctx.produksi.id, workshopId, picUserId: ctx.picDivisi.user.id, jumlah: 2, jenis: 'rutin', status: 'draft' },
  });

  it('PIC workshop hanya melihat kebutuhan workshopnya, bukan yang tanpa workshop atau milik workshop lain', async () => {
    const ctx = await setup();
    const a = await makeRequest(ctx, ctx.wsA.id);
    const b = await makeRequest(ctx, ctx.wsB.id);
    const semua = await makeRequest(ctx, null);

    expect(ids(await get('/api/v1/requests', ctx.picA))).toEqual([a.id]);
    // Kuota fixture (dibuat PIC tingkat divisi, tanpa workshop) ikut terlihat PIC tingkat divisi, tetapi tidak PIC workshop.
    expect(ids(await get('/api/v1/requests', ctx.picDivisi))).toEqual([ctx.quota.id, a.id, b.id, semua.id]);
    expect((await get(`/api/v1/requests/${b.id}`, ctx.picA)).status).toBe(404);
    expect((await get(`/api/v1/requests/${semua.id}`, ctx.picA)).status).toBe(404);
    expect((await get(`/api/v1/requests/${a.id}`, ctx.picA)).status).toBe(200);
    expect((await get('/api/v1/requests', ctx.picA)).body.meta.statusCounts).toMatchObject({ draft: 1 });
  });

  it('kebutuhan baru dari PIC workshop otomatis untuk workshopnya, dan workshop lain ditolak', async () => {
    const ctx = await setup();
    const post = (body, who) => api().post('/api/v1/requests').set(auth(who.token)).send({ jumlah: 2, jenis: 'rutin', majorIds: [], ...body });

    const tanpaIsian = await post({}, ctx.picA);
    expect(tanpaIsian.status).toBe(201);
    expect(tanpaIsian.body.data.workshopId).toBe(ctx.wsA.id);
    const semua = await post({ workshopId: null }, ctx.picA);
    expect(semua.body.data.workshopId).toBe(ctx.wsA.id);
    const lain = await post({ workshopId: ctx.wsB.id }, ctx.picA);
    expect(lain.status).toBe(400);
    expect(lain.body.error.details[0].field).toBe('workshopId');
    // PIC tanpa workshop bebas memilih, termasuk Semua workshop.
    expect((await post({ workshopId: ctx.wsB.id }, ctx.picDivisi)).body.data.workshopId).toBe(ctx.wsB.id);
    expect((await post({}, ctx.picDivisi)).body.data.workshopId).toBeNull();
  });

  it('PIC workshop tidak bisa memindahkan kebutuhannya ke workshop lain lewat ubah', async () => {
    const ctx = await setup();
    const a = await makeRequest(ctx, ctx.wsA.id);
    const res = await api().patch(`/api/v1/requests/${a.id}`).set(auth(ctx.picA.token)).send({ workshopId: ctx.wsB.id });
    expect(res.status).toBe(400);
    expect((await prisma.placementRequest.findUnique({ where: { id: a.id } })).workshopId).toBe(ctx.wsA.id);
  });
});

describe('perpanjangan, penilaian, dan nurturing', () => {
  it('perpanjangan hanya untuk peserta workshop PIC', async () => {
    const ctx = await setup();
    const a = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const b = await ctx.participant(ctx.produksi.id, ctx.wsB.id);
    const body = (p) => ({ participantId: p.id, alasan: 'Proyek belum selesai.', tanggalSelesaiBaru: addDays(T, 150) });

    const refused = await api().post('/api/v1/extension-requests').set(auth(ctx.picA.token)).send(body(b));
    expect(refused.status).toBe(404);
    expect(refused.body.message).toBe('Peserta tidak ditemukan.');
    expect((await api().post('/api/v1/extension-requests').set(auth(ctx.picA.token)).send(body(a))).status).toBe(201);
    const row = await prisma.extensionRequest.create({ data: { participantId: b.id, alasan: 'x', tanggalSelesaiLama: d(addDays(T, 120)), tanggalSelesaiBaru: d(addDays(T, 150)), status: 'diajukan', createdBy: ctx.hrd.user.id } });
    const list = await get('/api/v1/extension-requests', ctx.picA);
    expect(list.body.data.map((x) => x.participantId)).toEqual([a.id]);
    expect((await get('/api/v1/extension-requests', ctx.picB)).body.data.map((x) => x.participantId)).toEqual([b.id]);
    expect((await api().post(`/api/v1/extension-requests/${row.id}/approve`).set(auth(ctx.picA.token))).status).toBe(404);
    expect((await api().post(`/api/v1/extension-requests/${row.id}/approve`).set(auth(ctx.picB.token))).status).toBe(200);
  });

  it('daftar penilaian hanya memuat peserta workshop PIC', async () => {
    const ctx = await setup();
    const a = await ctx.participant(ctx.produksi.id, ctx.wsA.id, { selesai: addDays(T, 5) });
    await ctx.participant(ctx.produksi.id, ctx.wsB.id, { selesai: addDays(T, 5) });
    const res = await get('/api/v1/evaluations', ctx.picA);
    expect(res.body.data.map((x) => x.id)).toEqual([a.id]);
    expect((await get('/api/v1/evaluations', ctx.picDivisi)).body.data).toHaveLength(2);
  });

  it('peserta yang bisa dilaporkan nurturing hanya dari workshop PIC', async () => {
    const ctx = await setup();
    const a = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const b = await ctx.participant(ctx.produksi.id, ctx.wsB.id);
    const res = await get('/api/v1/nurturings/candidates', ctx.picA);
    expect(res.body.data.map((x) => x.id)).toEqual([a.id]);
    const report = (p) => api().post('/api/v1/nurturings').set(auth(ctx.picA.token))
      .send({ participantId: p.id, kategori: 'kedisiplinan', tanggalKejadian: T, kronologi: 'Terlambat tiga hari berturut-turut.' });
    expect((await report(b)).status).toBe(400);
  });
});

describe('rolling dan perbantuan antarworkshop', () => {
  const create = (body, who) => api().post('/api/v1/placement-changes').set(auth(who.token)).send(body);
  const approve = (id, who) => api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(who.token));
  const waiting = (who) => get('/api/v1/placement-changes?menunggu=true', who).then((r) => r.body.meta.total);

  it('rolling antarworkshop: workshop tujuan yang menyetujui, bukan workshop lain atau divisi lain', async () => {
    const ctx = await setup();
    const p = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const res = await create({ participantId: p.id, jenis: 'rolling', toDivisionId: ctx.produksi.id, toWorkshopId: ctx.wsB.id, alasan: 'Perlu belajar pengelasan.', tanggalMulai: T }, ctx.picA);
    expect(res.status).toBe(201);
    const id = res.body.data.id;

    // Tanpa email; notifikasi aplikasi (2026-11-19) dan antrean sama-sama untuk PIC workshop tujuan dan PIC tingkat divisi,
    // bukan PIC workshop pengusul atau divisi lain.
    expect(await prisma.notificationOutbox.count()).toBe(0);
    const notified = (await prisma.inboxNotification.findMany({ where: { jenis: 'rolling-perbantuan' } })).map((n) => n.userId).sort();
    expect(notified).toEqual([ctx.picB.user.id, ctx.picDivisi.user.id].sort());
    expect([await waiting(ctx.picB), await waiting(ctx.picDivisi), await waiting(ctx.picA), await waiting(ctx.picM)]).toEqual([1, 1, 0, 0]);
    expect((await get('/api/v1/placement-changes', ctx.picM)).body.meta.total).toBe(0);
    expect((await approve(id, ctx.picA)).status).toBe(403);
    expect((await approve(id, ctx.picM)).status).toBe(404);
    expect((await approve(id, ctx.picB)).body.data.status).toBe('disetujui_divisi');
    expect((await approve(id, ctx.hrd)).body.data.status).toBe('disetujui');
    expect(await prisma.participant.findUnique({ where: { id: p.id } })).toMatchObject({ divisionId: ctx.produksi.id, workshopId: ctx.wsB.id });
  });

  it('PIC tingkat divisi boleh menyetujui untuk workshop mana pun di divisinya', async () => {
    const ctx = await setup();
    const p = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const { id } = (await create({ participantId: p.id, jenis: 'rolling', toDivisionId: ctx.produksi.id, toWorkshopId: ctx.wsB.id, alasan: 'Rotasi terjadwal.', tanggalMulai: T }, ctx.picA)).body.data;
    expect((await approve(id, ctx.picDivisi)).body.data.status).toBe('disetujui_divisi');
  });

  it('rolling ke divisi tanpa workshop tertentu tidak bisa disetujui PIC workshop, hanya PIC divisi atau HRD', async () => {
    const ctx = await setup();
    const p = await ctx.participant(ctx.maintenance.id, ctx.wsM.id);
    const { id } = (await create({ participantId: p.id, jenis: 'rolling', toDivisionId: ctx.produksi.id, alasan: 'Rotasi lintas divisi.', tanggalMulai: T }, ctx.picM)).body.data;
    expect((await approve(id, ctx.picA)).status).toBe(404);
    expect((await approve(id, ctx.picDivisi)).body.data.status).toBe('disetujui_divisi');
  });

  it('PIC workshop hanya mengusulkan rolling untuk peserta workshopnya', async () => {
    const ctx = await setup();
    const a = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const b = await ctx.participant(ctx.produksi.id, ctx.wsB.id);
    const body = (p) => ({ participantId: p.id, jenis: 'rolling', toDivisionId: ctx.maintenance.id, alasan: 'Butuh pengalaman perawatan.', tanggalMulai: T });
    expect((await create(body(b), ctx.picA)).status).toBe(400);
    // Maintenance hanya punya PIC workshop: tanpa workshop tujuan usulan tidak punya penyetuju (audit 2026-11-19).
    const noWorkshop = await create(body(a), ctx.picA);
    expect(noWorkshop.status).toBe(400);
    expect(noWorkshop.body.error.details).toEqual([{ field: 'toWorkshopId', message: expect.stringContaining('Pilih workshop tujuan. Maintenance belum punya PIC tingkat divisi') }]);
    expect((await create({ ...body(a), toWorkshopId: ctx.wsM.id }, ctx.picA)).status).toBe(201);
  });

  it('perbantuan antarworkshop dalam satu divisi: tujuan otomatis workshop pengusul, asal yang menyetujui', async () => {
    const ctx = await setup();
    const a = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const own = await ctx.participant(ctx.produksi.id, ctx.wsB.id);
    const base = { jenis: 'perbantuan', alasan: 'Butuh tenaga tambahan.', tanggalMulai: T, tanggalSelesai: addDays(T, 5) };
    expect((await create({ ...base, participantId: own.id }, ctx.picB)).status).toBe(400);
    expect((await create({ ...base, participantId: a.id, toWorkshopId: ctx.wsA.id }, ctx.picB)).status).toBe(400);
    const res = await create({ ...base, participantId: a.id }, ctx.picB);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ toDivisionId: ctx.produksi.id, toWorkshopId: ctx.wsB.id, fromWorkshopId: ctx.wsA.id, divisiTertujuId: ctx.produksi.id, workshopTertujuId: ctx.wsA.id });
    expect((await approve(res.body.data.id, ctx.picB)).status).toBe(403);
    expect((await approve(res.body.data.id, ctx.picA)).body.data.status).toBe('disetujui_divisi');
  });

  it('perbantuan ke unit yang sama dengan penempatan peserta ditolak', async () => {
    const ctx = await setup();
    const a = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const res = await create({ participantId: a.id, jenis: 'perbantuan', toDivisionId: ctx.produksi.id, toWorkshopId: ctx.wsA.id, alasan: 'Salah pilih.', tanggalMulai: T, tanggalSelesai: addDays(T, 5) }, ctx.hrd);
    expect(res.status).toBe(400);
  });

  it('daftar peserta yang bisa dipilih mengikuti workshop PIC', async () => {
    const ctx = await setup();
    const a = await ctx.participant(ctx.produksi.id, ctx.wsA.id);
    const b = await ctx.participant(ctx.produksi.id, ctx.wsB.id);
    const lain = await ctx.participant(ctx.maintenance.id, ctx.wsM.id);
    const rolling = await get('/api/v1/placement-changes/candidates?jenis=rolling', ctx.picA);
    expect(rolling.body.data.map((x) => x.id)).toEqual([a.id]);
    const perbantuan = await get('/api/v1/placement-changes/candidates?jenis=perbantuan', ctx.picA);
    expect(perbantuan.body.data.map((x) => x.id).sort()).toEqual([b.id, lain.id].sort());
    const divisi = await get('/api/v1/placement-changes/candidates?jenis=perbantuan', ctx.picDivisi);
    expect(divisi.body.data.map((x) => x.id)).toEqual([lain.id]);
  });
});

describe('pengaturan kompetensi penilaian', () => {
  const settingsOf = (who) => get('/api/v1/evaluations/aspects', who).then((r) => r.body.data);
  const save = (divisionId, body, who) => api().put(`/api/v1/evaluations/aspects/${divisionId}`).set(auth(who.token)).send(body);
  const wsIds = (data) => data.divisions[0].workshops.map((w) => w.id).sort((a, b) => a - b);

  it('PIC workshop hanya melihat workshopnya; PIC divisi dan HRD melihat semua workshop divisi', async () => {
    const ctx = await setup();
    expect(wsIds(await settingsOf(ctx.picA))).toEqual([ctx.wsA.id]);
    expect(wsIds(await settingsOf(ctx.picB))).toEqual([ctx.wsB.id]);
    expect(wsIds(await settingsOf(ctx.picDivisi))).toEqual([ctx.wsA.id, ctx.wsB.id]);
    expect((await settingsOf(ctx.hrd)).divisions.find((dv) => dv.id === ctx.produksi.id).workshops).toHaveLength(2);
  });

  it('PIC workshop hanya mengubah kompetensi workshopnya; kompetensi divisi dan workshop lain tidak tersentuh', async () => {
    const ctx = await setup();
    await prisma.workshop.update({ where: { id: ctx.wsB.id }, data: { aspekPenilaian: ['Milik workshop lain'], kompetensiKeahlian: 'Las' } });
    const res = await save(ctx.produksi.id, {
      aspekPenilaian: ['Coba ubah divisi'], kompetensiKeahlian: 'Judul divisi',
      workshops: [{ id: ctx.wsA.id, aspekPenilaian: ['Merakit rangka', 'K3'], kompetensiKeahlian: 'Perakitan' }],
    }, ctx.picA);
    expect(res.status).toBe(200);
    expect(res.body.data.workshops.map((w) => w.id)).toEqual([ctx.wsA.id]);
    expect(await prisma.workshop.findUnique({ where: { id: ctx.wsA.id } })).toMatchObject({ aspekPenilaian: ['Merakit rangka', 'K3'], kompetensiKeahlian: 'Perakitan' });
    const division = await prisma.division.findUnique({ where: { id: ctx.produksi.id } });
    expect(division.aspekPenilaian).toBeNull();
    expect(division.kompetensiKeahlian).toBeNull();
    expect(await prisma.workshop.findUnique({ where: { id: ctx.wsB.id } })).toMatchObject({ aspekPenilaian: ['Milik workshop lain'], kompetensiKeahlian: 'Las' });
    // Catatan audit hanya memuat workshop yang diubah, bukan kompetensi divisi yang tidak disentuh.
    const log = await prisma.auditLog.findFirst({ where: { entity: 'divisions', action: 'aspek_penilaian' } });
    expect(log.newValue.workshops.map((w) => w.id)).toEqual([ctx.wsA.id]);
    expect(log.newValue.aspekPenilaian).toBeUndefined();
  });

  it('PIC workshop tidak bisa mengirim kompetensi workshop lain', async () => {
    const ctx = await setup();
    const res = await save(ctx.produksi.id, {
      aspekPenilaian: [], workshops: [{ id: ctx.wsA.id, aspekPenilaian: ['Kompetensi satu'] }, { id: ctx.wsB.id, aspekPenilaian: ['Menyusup masuk'] }],
    }, ctx.picA);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('workshops.1.id');
    expect(await prisma.workshop.findUnique({ where: { id: ctx.wsA.id } })).toMatchObject({ aspekPenilaian: null });
    expect(await prisma.workshop.findUnique({ where: { id: ctx.wsB.id } })).toMatchObject({ aspekPenilaian: null });
  });

  it('PIC tingkat divisi tetap mengubah divisi dan semua workshopnya', async () => {
    const ctx = await setup();
    const res = await save(ctx.produksi.id, {
      aspekPenilaian: ['Divisi satu', 'Divisi dua'], kompetensiKeahlian: 'Produksi',
      workshops: [{ id: ctx.wsA.id, aspekPenilaian: ['Perakitan rangka'] }, { id: ctx.wsB.id, aspekPenilaian: ['Pengelasan dasar'] }],
    }, ctx.picDivisi);
    expect(res.status).toBe(200);
    expect(res.body.data.workshops).toHaveLength(2);
    expect(await prisma.division.findUnique({ where: { id: ctx.produksi.id } })).toMatchObject({ aspekPenilaian: ['Divisi satu', 'Divisi dua'], kompetensiKeahlian: 'Produksi' });
  });
});
