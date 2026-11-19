import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { CATCH_UP, catchUpDailyJobs } from '../src/jobs/index.js';
import { appendNote, applyDueRollings } from '../src/modules/placement-changes/placement-changes.service.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createSchool, inboxOf, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
const short = (s) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d(s));
beforeEach(resetDb);

let seq = 0;
async function setup() {
  const produksi = await prisma.division.create({ data: { name: 'Produksi' } });
  const maintenance = await prisma.division.create({ data: { name: 'Maintenance' } });
  const wsMekanik = await prisma.workshop.create({ data: { divisionId: maintenance.id, name: 'WS Mekanik' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool();
  const surat = await createFile('surat_pengajuan');
  const picProduksi = await loginAs('divisi', { divisionId: produksi.id, email: 'produksi@uji.test' });
  const picMaintenance = await loginAs('divisi', { divisionId: maintenance.id, email: 'maintenance@uji.test' });
  const hrd = await loginAs('hrd');
  const quota = await prisma.placementRequest.create({ data: { nomor: 'REQ-2099-7', divisionId: produksi.id, picUserId: picProduksi.user.id, jumlah: 9, jenis: 'rutin', status: 'dibuka', alasan: 'x' } });
  async function participant(divisionId = produksi.id) {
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
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(addDays(T, -30)), tanggalSelesai: d(addDays(T, 120)), divisionId, status: 'aktif',
      },
    });
  }
  return { produksi, maintenance, wsMekanik, picProduksi, picMaintenance, hrd, participant };
}

describe('rolling dan perbantuan (workflow bagian 1)', () => {
  it('rolling: divisi asal mengusulkan, divisi tujuan lalu HRD menyetujui, penempatan berubah dan tercatat', async () => {
    const ctx = await setup();
    const p = await ctx.participant();
    const body = { participantId: p.id, jenis: 'rolling', toDivisionId: ctx.maintenance.id, toWorkshopId: ctx.wsMekanik.id, alasan: 'Butuh pengalaman perawatan mesin.', tanggalMulai: T };
    expect((await api().post('/api/v1/placement-changes').set(auth(ctx.picMaintenance.token)).send(body)).status).toBe(400);
    const created = await api().post('/api/v1/placement-changes').set(auth(ctx.picProduksi.token)).send(body);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ status: 'diajukan', divisiTertujuId: ctx.maintenance.id });
    // Divisi tujuan diberi tahu lewat notifikasi aplikasi (2026-11-19), tanpa email; pengusul tidak.
    expect(await prisma.notificationOutbox.count()).toBe(0);
    expect((await inboxOf(ctx.picMaintenance.user.id, 'rolling-perbantuan')).map((n) => n.judul)).toEqual([`Rolling ${p.nama} menunggu persetujuan Anda`]);
    expect(await inboxOf(ctx.picProduksi.user.id)).toEqual([]);
    expect((await api().post('/api/v1/placement-changes').set(auth(ctx.picProduksi.token)).send(body)).status).toBe(409);

    const id = created.body.data.id;
    // Antrean beranda: menunggu divisi tujuan, bukan divisi pengusul atau HRD.
    const waiting = (token) => api().get('/api/v1/placement-changes?menunggu=true').set(auth(token)).then((r) => r.body.meta.total);
    expect([await waiting(ctx.picMaintenance.token), await waiting(ctx.picProduksi.token), await waiting(ctx.hrd.token)]).toEqual([1, 0, 0]);
    expect((await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.picProduksi.token))).status).toBe(403);
    const step1 = await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.picMaintenance.token));
    expect(step1.body.data.status).toBe('disetujui_divisi');
    expect([await waiting(ctx.picMaintenance.token), await waiting(ctx.hrd.token)]).toEqual([0, 1]);
    expect((await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.picMaintenance.token))).status).toBe(403);
    const step2 = await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.hrd.token));
    expect(step2.body.data.status).toBe('disetujui');
    expect((await inboxOf(ctx.hrd.user.id, 'rolling-perbantuan')).map((n) => n.judul)).toEqual([`Rolling ${p.nama} menunggu persetujuan HRD`]);
    expect((await inboxOf(ctx.picProduksi.user.id, 'rolling-perbantuan')).map((n) => n.judul)).toEqual([`Rolling ${p.nama} disetujui HRD`]);
    expect(step2.body.data.appliedAt).not.toBeNull();
    expect(await prisma.participant.findUnique({ where: { id: p.id } })).toMatchObject({ divisionId: ctx.maintenance.id, workshopId: ctx.wsMekanik.id });
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: p.id, action: 'update_penempatan' } });
    expect(log.reason).toContain('Rolling disetujui HRD');
    // Keterangan PKL Berjalan mencatat asal rolling (2026-11-12).
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).keterangan).toBe(`Rolling dari Produksi mulai ${short(T)}`);
    expect(log.newValue.keterangan).toBe(`Rolling dari Produksi mulai ${short(T)}`);
  });

  it('peserta yang mundur setelah rolling disetujui tidak dipindah oleh job harian', async () => {
    const ctx = await setup();
    const p = await ctx.participant();
    const { id } = (await api().post('/api/v1/placement-changes').set(auth(ctx.picProduksi.token))
      .send({ participantId: p.id, jenis: 'rolling', toDivisionId: ctx.maintenance.id, alasan: 'Rotasi terjadwal.', tanggalMulai: addDays(T, 7) })).body.data;
    await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.picMaintenance.token));
    await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.hrd.token));
    await prisma.participant.update({ where: { id: p.id }, data: { status: 'mengundurkan_diri' } });

    expect(await applyDueRollings(addDays(T, 7))).toEqual({ applied: 0 });
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).divisionId).toBe(ctx.produksi.id);
  });

  it('usulan lama untuk peserta yang sudah mundur tidak bisa disetujui, tetapi bisa ditolak', async () => {
    const ctx = await setup();
    const p = await ctx.participant();
    const { id } = (await api().post('/api/v1/placement-changes').set(auth(ctx.picProduksi.token))
      .send({ participantId: p.id, jenis: 'rolling', toDivisionId: ctx.maintenance.id, alasan: 'Kebutuhan kerja.', tanggalMulai: T })).body.data;
    await prisma.participant.update({ where: { id: p.id }, data: { status: 'mengundurkan_diri' } });

    const res = await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.picMaintenance.token));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATE');
    expect((await prisma.placementChange.findUnique({ where: { id } })).status).toBe('diajukan');
    expect((await api().post(`/api/v1/placement-changes/${id}/reject`).set(auth(ctx.picMaintenance.token)).send({ alasan: 'Peserta mundur.' })).status).toBe(200);
  });

  it('rolling bertanggal nanti diterapkan job harian pada tanggal efektifnya; catatan HRD di Keterangan tetap ada', async () => {
    const ctx = await setup();
    const p = await ctx.participant();
    await prisma.participant.update({ where: { id: p.id }, data: { keterangan: 'Anak magang rajin' } });
    const { id } = (await api().post('/api/v1/placement-changes').set(auth(ctx.picProduksi.token))
      .send({ participantId: p.id, jenis: 'rolling', toDivisionId: ctx.maintenance.id, alasan: 'Rotasi terjadwal.', tanggalMulai: addDays(T, 7) })).body.data;
    await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.picMaintenance.token));
    await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.hrd.token));
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).divisionId).toBe(ctx.produksi.id);
    expect(await applyDueRollings(T)).toEqual({ applied: 0 });
    expect(await applyDueRollings(addDays(T, 7))).toEqual({ applied: 1 });
    expect(await prisma.participant.findUnique({ where: { id: p.id } })).toMatchObject({
      divisionId: ctx.maintenance.id, keterangan: `Anak magang rajin\nRolling dari Produksi mulai ${short(addDays(T, 7))}`,
    });
  });

  it('rolling yang tanggal efektifnya terlewat saat server mati diterapkan begitu server menyala', async () => {
    const ctx = await setup();
    const p = await ctx.participant();
    const { id } = (await api().post('/api/v1/placement-changes').set(auth(ctx.picProduksi.token))
      .send({ participantId: p.id, jenis: 'rolling', toDivisionId: ctx.maintenance.id, alasan: 'Rotasi terjadwal.', tanggalMulai: addDays(T, 1) })).body.data;
    await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.picMaintenance.token));
    await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.hrd.token));
    // Hari efektifnya tiba tanpa job pukul 00.15 berjalan.
    await prisma.placementChange.update({ where: { id }, data: { tanggalMulai: d(T) } });
    expect(Object.keys(CATCH_UP)).toEqual(['participant-status', 'mou-expire', 'rolling-apply']);
    await catchUpDailyJobs();
    expect(await prisma.participant.findUnique({ where: { id: p.id } })).toMatchObject({ divisionId: ctx.maintenance.id, keterangan: `Rolling dari Produksi mulai ${short(T)}` });
  });

  it('perbantuan disetujui HRD tercatat di Keterangan tanpa mengubah penempatan', async () => {
    const ctx = await setup();
    const p = await ctx.participant(ctx.produksi.id);
    const { id } = (await api().post('/api/v1/placement-changes').set(auth(ctx.picMaintenance.token))
      .send({ participantId: p.id, jenis: 'perbantuan', toWorkshopId: ctx.wsMekanik.id, alasan: 'Overhaul mesin press.', tanggalMulai: T, tanggalSelesai: addDays(T, 5) })).body.data;
    await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.picProduksi.token));
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).keterangan).toBeNull();
    await api().post(`/api/v1/placement-changes/${id}/approve`).set(auth(ctx.hrd.token));
    expect(await prisma.participant.findUnique({ where: { id: p.id } })).toMatchObject({
      divisionId: ctx.produksi.id, keterangan: `Perbantuan ke Maintenance, WS Mekanik ${short(T)} sampai ${short(addDays(T, 5))}`,
    });
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: p.id, action: 'perbantuan' } });
    expect(log.reason).toBe(`Perbantuan disetujui HRD (usulan #${id}): Overhaul mesin press.`);
  });

  it('catatan otomatis menggantikan isi lama hanya bila gabungannya melewati 500 karakter', () => {
    expect(appendNote(null, 'Baru')).toBe('Baru');
    expect(appendNote('  ', 'Baru')).toBe('Baru');
    expect(appendNote('Lama', 'Baru')).toBe('Lama\nBaru');
    expect(appendNote('x'.repeat(498), 'Baru')).toBe('Baru');
  });

  it('perbantuan: divisi yang butuh meminta, divisi asal bisa menolak dengan alasan; penempatan tidak berubah', async () => {
    const ctx = await setup();
    const p = await ctx.participant(ctx.produksi.id);
    const candidates = await api().get('/api/v1/placement-changes/candidates?jenis=perbantuan').set(auth(ctx.picMaintenance.token));
    expect(candidates.body.data.map((c) => c.id)).toContain(p.id);
    const missingEnd = await api().post('/api/v1/placement-changes').set(auth(ctx.picMaintenance.token))
      .send({ participantId: p.id, jenis: 'perbantuan', alasan: 'Overhaul mesin press.', tanggalMulai: T });
    expect(missingEnd.status).toBe(400);
    const created = await api().post('/api/v1/placement-changes').set(auth(ctx.picMaintenance.token))
      .send({ participantId: p.id, jenis: 'perbantuan', alasan: 'Overhaul mesin press.', tanggalMulai: T, tanggalSelesai: addDays(T, 5) });
    expect(created.body.data).toMatchObject({ toDivisionId: ctx.maintenance.id, divisiTertujuId: ctx.produksi.id });
    const id = created.body.data.id;
    expect((await api().post(`/api/v1/placement-changes/${id}/reject`).set(auth(ctx.picMaintenance.token)).send({ alasan: 'Batal saja ya.' })).status).toBe(403);
    const rejected = await api().post(`/api/v1/placement-changes/${id}/reject`).set(auth(ctx.picProduksi.token)).send({ alasan: 'Sedang target produksi akhir bulan.' });
    expect(rejected.body.data).toMatchObject({ status: 'ditolak', rejectReason: 'Sedang target produksi akhir bulan.' });
    expect((await prisma.participant.findUnique({ where: { id: p.id } })).divisionId).toBe(ctx.produksi.id);

    const mine = await api().get('/api/v1/placement-changes').set(auth(ctx.picProduksi.token));
    expect(mine.body.meta.statusCounts.ditolak).toBe(1);
  });
});
