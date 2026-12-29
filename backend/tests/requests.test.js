import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { TRANSITIONS, assertTransition, markFulfilled } from '../src/modules/requests/requests.service.js';
import { addDays, today } from '../src/utils/dates.js';
import { nextDocumentNumber } from '../src/utils/document-number.js';
import { api, auth, companyId, createFile, createSchool, inboxOf, loginAs, resetDb } from './helpers.js';

const T = today();
beforeEach(resetDb);

async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const other = await prisma.division.create({ data: { name: 'Maintenance' } });
  const workshop = await prisma.workshop.create({ data: { divisionId: division.id, name: 'WS Perakitan' } });
  const otherWorkshop = await prisma.workshop.create({ data: { divisionId: other.id, name: 'WS Mekanik' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const major2 = await prisma.major.create({ data: { name: 'Teknik Elektro' } });
  const divisi = await loginAs('divisi', { divisionId: division.id });
  const hrd = await loginAs('hrd');
  return { division, other, workshop, otherWorkshop, major, major2, divisi, hrd };
}

const complete = (ctx, extra = {}) => ({
  workshopId: ctx.workshop.id, jumlah: 3, jenis: 'rutin', periodeMulai: addDays(T, 30), periodeSelesai: addDays(T, 210),
  alasan: 'Pengganti peserta yang selesai.', persyaratan: 'Kelas XII.', majorIds: [ctx.major.id], ...extra,
});

describe('state machine pengajuan (instruksi 6.1)', () => {
  it('hanya transisi di tabel yang sah, oleh pihak yang benar', () => {
    const allowed = [];
    for (const [from, targets] of Object.entries(TRANSITIONS)) for (const [to, by] of Object.entries(targets)) allowed.push(`${from}>${to}:${by}`);
    expect(allowed.sort()).toEqual([
      'diajukan>disetujui:hrd', 'diajukan>ditolak:hrd', 'dibuka>terpenuhi:sistem,hrd',
      'disetujui>dibuka:hrd', 'draft>diajukan:divisi', 'perlu_revisi>diajukan:divisi',
    ]);
    expect(() => assertTransition('draft', 'disetujui', 'hrd')).toThrow(/Draft tidak bisa diubah ke Disetujui/);
    expect(() => assertTransition('diajukan', 'disetujui', 'divisi')).toThrow();
    expect(() => assertTransition('ditolak', 'diajukan', 'divisi')).toThrow();
    expect(() => assertTransition('dibuka', 'terpenuhi', 'divisi')).toThrow();
    expect(() => assertTransition('dibuka', 'terpenuhi', 'hrd')).not.toThrow();
    // Minta revisi dihapus 2026-11-20: HRD merevisi sendiri pengajuan yang Diajukan.
    expect(() => assertTransition('diajukan', 'perlu_revisi', 'hrd')).toThrow();
  });
});

describe('jurusan baru dari form kebutuhan', () => {
  it('langsung masuk daftar jurusan; nama yang sama memakai jurusan yang ada, yang nonaktif diaktifkan lagi', async () => {
    const ctx = await setup();
    const created = await api().post('/api/v1/requests').set(auth(ctx.divisi.token))
      .send(complete(ctx, { majorNames: ['  teknik   mesin ', 'Desain Komunikasi  Visual'] }));
    expect(created.status).toBe(201);
    expect(created.body.data.majors.map((m) => m.name)).toEqual(['Desain Komunikasi Visual', 'Teknik Mesin']);
    expect(await prisma.major.count()).toBe(3);
    const log = await prisma.auditLog.findFirst({ where: { entity: 'majors', action: 'create' } });
    expect(log).toMatchObject({ userId: ctx.divisi.user.id, newValue: { name: 'Desain Komunikasi Visual' } });

    await prisma.major.update({ where: { id: ctx.major2.id }, data: { isActive: false } });
    const updated = await api().patch(`/api/v1/requests/${created.body.data.id}`).set(auth(ctx.divisi.token)).send({ majorNames: ['TEKNIK ELEKTRO'] });
    expect(updated.status).toBe(200);
    expect(updated.body.data.majors.map((m) => m.name)).toEqual(['Desain Komunikasi Visual', 'Teknik Elektro', 'Teknik Mesin']);
    expect((await prisma.major.findUnique({ where: { id: ctx.major2.id } })).isActive).toBe(true);

    const tooShort = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx, { majorNames: [' x '] }));
    expect(tooShort.status).toBe(400);
    expect(await prisma.major.count()).toBe(3);
  });
});

describe('alur pengajuan sampai kuota dibuka', () => {
  it('draft yang tidak jadi diajukan bisa dihapus; yang sudah diajukan tidak (audit 2026-11-19)', async () => {
    const ctx = await setup();
    const draft = (await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send({ jumlah: 1, jenis: 'rutin', majorIds: [] })).body.data;
    const removed = await api().delete(`/api/v1/requests/${draft.id}`).set(auth(ctx.divisi.token));
    expect(removed.status).toBe(200);
    expect(await prisma.placementRequest.findUnique({ where: { id: draft.id } })).toBeNull();
    expect(await prisma.auditLog.findFirst({ where: { entity: 'placement_requests', entityId: draft.id, action: 'delete' } })).not.toBeNull();

    const full = (await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx))).body.data;
    await api().post(`/api/v1/requests/${full.id}/submit`).set(auth(ctx.divisi.token));
    const blocked = await api().delete(`/api/v1/requests/${full.id}`).set(auth(ctx.divisi.token));
    expect(blocked.status).toBe(409);
  });

  it('Draft, Diajukan, direvisi HRD, Disetujui, Dibuka, Terpenuhi', async () => {
    const ctx = await setup();
    const created = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send({ jumlah: 3, jenis: 'rutin', majorIds: [] });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ status: 'draft', nomor: null, divisionId: ctx.division.id, pic: { id: ctx.divisi.user.id } });
    const id = created.body.data.id;

    const incomplete = await api().post(`/api/v1/requests/${id}/submit`).set(auth(ctx.divisi.token));
    expect(incomplete.status).toBe(400);
    expect(incomplete.body.error.details.map((d) => d.field)).toEqual(['periodeMulai', 'periodeSelesai', 'alasan', 'majorIds']);

    await api().patch(`/api/v1/requests/${id}`).set(auth(ctx.divisi.token)).send(complete(ctx));
    const submitted = await api().post(`/api/v1/requests/${id}/submit`).set(auth(ctx.divisi.token));
    expect(submitted.body.data).toMatchObject({ status: 'diajukan', nomor: `REQ-${T.slice(0, 4)}-0001` });

    expect((await api().patch(`/api/v1/requests/${id}`).set(auth(ctx.divisi.token)).send({ jumlah: 9 })).status).toBe(409);

    // Minta revisi tidak ada lagi (2026-11-20); HRD merevisi isi pengajuan sendiri selama Diajukan.
    expect((await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'perlu_revisi', catatan: 'x' })).status).toBe(400);
    const revisi = await api().patch(`/api/v1/requests/${id}`).set(auth(ctx.hrd.token)).send({ majorIds: [ctx.major.id, ctx.major2.id], jumlah: 4 });
    expect(revisi.status).toBe(200);
    expect(revisi.body.data).toMatchObject({ status: 'diajukan', jumlah: 4 });
    expect(revisi.body.data.majors.map((m) => m.id).sort()).toEqual([ctx.major.id, ctx.major2.id].sort());
    // PIC diberi tahu lewat notifikasi aplikasi, tanpa email.
    expect(await prisma.notificationOutbox.count()).toBe(0);
    const [revisiNote] = await inboxOf(ctx.divisi.user.id, 'status-kebutuhan');
    expect(revisiNote).toMatchObject({ judul: `Kebutuhan PKL REQ-${T.slice(0, 4)}-0001 direvisi HRD`, tautan: `/kebutuhan/${id}` });
    expect(revisiNote.isi).toMatch(/^HRD mengubah jumlah peserta dan jurusan utama\./);
    expect(await inboxOf(ctx.hrd.user.id)).toEqual([]);
    const log = await prisma.auditLog.findFirst({ where: { entity: 'placement_requests', entityId: id, action: 'revisi_hrd' } });
    expect(log).toMatchObject({ oldValue: { jumlah: 3 }, newValue: { jumlah: 4 } });
    // Simpan tanpa perubahan tidak mencatat atau memberi tahu apa pun.
    await api().patch(`/api/v1/requests/${id}`).set(auth(ctx.hrd.token)).send({ jumlah: 4 });
    expect(await inboxOf(ctx.divisi.user.id, 'status-kebutuhan')).toHaveLength(1);

    const approved = await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'disetujui', jumlah: 2 });
    expect(approved.body.data).toMatchObject({ status: 'disetujui', jumlah: 2, reviewer: { id: ctx.hrd.user.id } });
    const afterApproval = await api().patch(`/api/v1/requests/${id}`).set(auth(ctx.hrd.token)).send({ jumlah: 1 });
    expect(afterApproval.status).toBe(409);
    expect(afterApproval.body.message).toBe('HRD hanya bisa merevisi pengajuan yang berstatus Diajukan.');

    const late = await api().post(`/api/v1/requests/${id}/publish`).set(auth(ctx.hrd.token)).send({ batasPendaftaran: addDays(T, 40) });
    expect(late.status).toBe(400);
    expect(late.body.error.details[0].field).toBe('batasPendaftaran');
    const published = await api().post(`/api/v1/requests/${id}/publish`).set(auth(ctx.hrd.token)).send({ batasPendaftaran: addDays(T, 14) });
    expect(published.body.data).toMatchObject({ status: 'dibuka', batasPendaftaran: addDays(T, 14), pendaftaranDitutup: false });

    await prisma.$transaction((tx) => markFulfilled(tx, id));
    expect((await prisma.placementRequest.findUnique({ where: { id } })).status).toBe('terpenuhi');

    const actions = (await prisma.auditLog.findMany({ where: { entity: 'placement_requests', entityId: id }, orderBy: { id: 'asc' } })).map((l) => l.action);
    expect(actions).toEqual(['create', 'submit', 'revisi_hrd', 'review', 'publish', 'fulfilled']);
  });

  it('revisi HRD tidak boleh mengosongkan isian wajib atau memakai tanggal mulai yang sudah lewat (2026-12-28)', async () => {
    const ctx = await setup();
    const { id } = (await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx))).body.data;
    await api().post(`/api/v1/requests/${id}/submit`).set(auth(ctx.divisi.token));
    const revise = (body) => api().patch(`/api/v1/requests/${id}`).set(auth(ctx.hrd.token)).send(body);

    const empty = await revise({ majorIds: [], periodeMulai: null, periodeSelesai: null, alasan: '' });
    expect(empty.status).toBe(400);
    expect(empty.body.error.code).toBe('REQUEST_INCOMPLETE');
    expect(empty.body.error.details.map((d) => d.field)).toEqual(['periodeMulai', 'periodeSelesai', 'alasan', 'majorIds']);
    const past = await revise({ periodeMulai: addDays(T, -1) });
    expect(past.status).toBe(400);
    expect(past.body.error.details[0].field).toBe('periodeMulai');
    expect(await prisma.placementRequestMajor.count({ where: { requestId: id } })).toBe(1);
    // Jurusan yang diketik ikut dihitung sebagai jurusan yang dipilih.
    expect((await revise({ majorIds: [], majorNames: ['Teknik Las'] })).status).toBe(200);

    // Pengajuan yang terlanjur kosong sebelum pemeriksaan ini ada tidak bisa disetujui, tetapi tetap bisa ditolak.
    await prisma.placementRequestMajor.deleteMany({ where: { requestId: id } });
    const approve = await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'disetujui' });
    expect(approve.status).toBe(400);
    expect(approve.body.error.code).toBe('REQUEST_INCOMPLETE');
    expect((await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'ditolak', catatan: 'Tidak jadi.' })).status).toBe(200);
  });

  it('revisi yang tiba saat pengajuan sedang disetujui menunggu lalu ditolak (2026-12-28)', async () => {
    const ctx = await setup();
    const { id } = (await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx))).body.data;
    await api().post(`/api/v1/requests/${id}/submit`).set(auth(ctx.divisi.token));
    let pending;
    await prisma.$transaction(async (tx) => {
      await tx.placementRequest.update({ where: { id }, data: { status: 'disetujui' } });
      pending = api().patch(`/api/v1/requests/${id}`).set(auth(ctx.hrd.token)).send({ jumlah: 9 }).then((res) => res);
      // Beri waktu supaya revisi sampai ke pemeriksaan status selagi persetujuan belum disimpan.
      await new Promise((resolve) => { setTimeout(resolve, 700); });
    });
    expect((await pending).status).toBe(409);
    expect(await prisma.placementRequest.findUnique({ where: { id } })).toMatchObject({ status: 'disetujui', jumlah: 3 });
  });

  it('menolak transisi tidak sah dengan 409 dan alasan wajib saat ditolak', async () => {
    const ctx = await setup();
    const { body } = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx));
    const id = body.data.id;
    expect((await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'disetujui' })).status).toBe(409);
    expect((await api().post(`/api/v1/requests/${id}/publish`).set(auth(ctx.hrd.token)).send({ batasPendaftaran: addDays(T, 5) })).status).toBe(409);
    await api().post(`/api/v1/requests/${id}/submit`).set(auth(ctx.divisi.token));
    expect((await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'ditolak' })).body.error.details[0])
      .toEqual({ field: 'catatan', message: 'Tulis alasan penolakan.' });
    const rejected = await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'ditolak', catatan: 'Kuota tahun ini penuh.' });
    expect(rejected.body.data.status).toBe('ditolak');
    expect((await api().post(`/api/v1/requests/${id}/submit`).set(auth(ctx.divisi.token))).status).toBe(409);
  });

  // Alur umum tahap 2 (2026-11-11): kuota final boleh lebih kecil dari usulan, tidak lebih besar.
  it('jumlah yang disahkan HRD tidak boleh melebihi usulan Divisi', async () => {
    const ctx = await setup();
    const { body } = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx));
    const id = body.data.id;
    await api().post(`/api/v1/requests/${id}/submit`).set(auth(ctx.divisi.token));
    const over = await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'disetujui', jumlah: 4 });
    expect(over.status).toBe(400);
    expect(over.body.error.details).toEqual([{ field: 'jumlah', message: 'Jumlah yang disahkan paling banyak 3 peserta, sesuai usulan Divisi.' }]);
    expect((await prisma.placementRequest.findUnique({ where: { id } })).status).toBe('diajukan');
    const same = await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'disetujui', jumlah: 3 });
    expect(same.body.data).toMatchObject({ status: 'disetujui', jumlah: 3 });
  });

  // Alur umum tahap 3 (2026-11-11): HRD menutup pendaftaran sebelum kuota penuh.
  it('HRD menutup pendaftaran: Terpenuhi, tercatat, PIC diberi tahu di aplikasi, hilang dari portal', async () => {
    const ctx = await setup();
    const { body } = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx));
    const id = body.data.id;
    const close = (token, alasan) => api().post(`/api/v1/requests/${id}/close`).set(auth(token)).send({ alasan });
    await api().post(`/api/v1/requests/${id}/submit`).set(auth(ctx.divisi.token));
    expect((await close(ctx.hrd.token, 'Sudah cukup.')).status).toBe(409);
    await api().post(`/api/v1/requests/${id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'disetujui' });
    await api().post(`/api/v1/requests/${id}/publish`).set(auth(ctx.hrd.token)).send({ batasPendaftaran: addDays(T, 10) });
    const school = await createSchool();
    const surat = await createFile('surat_pengajuan');
    await prisma.application.create({
      data: {
        noRegistrasi: 'REG-2099-0002', requestId: id, schoolId: school.id, source: 'sekolah', contactName: 'x', contactEmail: 'x@uji.test',
        contactPhone: '0811', suratPengajuanFileId: surat.id,
        students: { create: [
          { noRegistrasiPeserta: 'REG-2099-0002-01', nama: 'Menunggu', majorId: ctx.major.id, nisnNim: '0011223355', email: 'a@uji.test', phone: '0811' },
          { noRegistrasiPeserta: 'REG-2099-0002-02', nama: 'Ditolak', majorId: ctx.major.id, nisnNim: '0011223366', email: 'b@uji.test', phone: '0811', status: 'ditolak' },
        ] },
      },
    });
    expect((await api().get(`/api/v1/requests/${id}`).set(auth(ctx.hrd.token))).body.data).toMatchObject({ terisi: 0, pelamarMenunggu: 1 });

    expect((await close(ctx.divisi.token, 'Sudah cukup.')).status).toBe(403);
    const noReason = await close(ctx.hrd.token, ' ');
    expect(noReason.status).toBe(400);
    expect(noReason.body.error.details[0].field).toBe('alasan');

    const closed = await close(ctx.hrd.token, 'Divisi sudah mendapat peserta dari jalur lain.');
    expect(closed.status).toBe(200);
    expect(closed.body.data).toMatchObject({
      status: 'terpenuhi', closeReason: 'Divisi sudah mendapat peserta dari jalur lain.', closer: { id: ctx.hrd.user.id }, terisi: 0, pelamarMenunggu: 1,
    });
    expect(closed.body.data.closedAt).toBeTruthy();
    const log = await prisma.auditLog.findFirst({ where: { entity: 'placement_requests', entityId: id, action: 'close' } });
    expect(log).toMatchObject({ reason: 'Divisi sudah mendapat peserta dari jalur lain.', userId: ctx.hrd.user.id });
    expect(await prisma.notificationOutbox.count({ where: { recipient: ctx.divisi.user.email } })).toBe(0);
    expect((await api().get(`/api/v1/public/quotas/${id}`)).status).toBe(404);
    expect((await close(ctx.hrd.token, 'Tutup lagi.')).status).toBe(409);
  });

  it('validasi tanggal, workshop divisi lain, dan jurusan nonaktif', async () => {
    const ctx = await setup();
    const inactive = await prisma.major.create({ data: { name: 'Akuntansi', isActive: false } });
    const res = await api().post('/api/v1/requests').set(auth(ctx.divisi.token))
      .send(complete(ctx, { workshopId: ctx.otherWorkshop.id, majorIds: [inactive.id] }));
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toEqual(['workshopId', 'majorIds']);
    const dates = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx, { periodeSelesai: addDays(T, 10) }));
    expect(dates.body.error.details[0]).toEqual({ field: 'periodeSelesai', message: 'Tanggal selesai harus setelah tanggal mulai.' });
    const { body } = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx, { periodeMulai: addDays(T, -1), periodeSelesai: addDays(T, 100) }));
    const past = await api().post(`/api/v1/requests/${body.data.id}/submit`).set(auth(ctx.divisi.token));
    expect(past.body.error.details[0].field).toBe('periodeMulai');
  });
});

describe('hak akses dan scoping', () => {
  it('Divisi hanya melihat pengajuan divisinya; HRD melihat semua', async () => {
    const ctx = await setup();
    const mine = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx));
    const otherDivisi = await loginAs('divisi', { divisionId: ctx.other.id });
    await api().post('/api/v1/requests').set(auth(otherDivisi.token)).send(complete(ctx, { workshopId: ctx.otherWorkshop.id }));

    expect((await api().get('/api/v1/requests').set(auth(ctx.divisi.token))).body.meta.total).toBe(1);
    expect((await api().get('/api/v1/requests').set(auth(ctx.hrd.token))).body.meta.total).toBe(2);
    expect((await api().get(`/api/v1/requests/${mine.body.data.id}`).set(auth(otherDivisi.token))).status).toBe(404);
    expect((await api().patch(`/api/v1/requests/${mine.body.data.id}`).set(auth(otherDivisi.token)).send({ jumlah: 1 })).status).toBe(404);
    // Filter divisionId diabaikan untuk akun Divisi.
    expect((await api().get(`/api/v1/requests?divisionId=${ctx.other.id}`).set(auth(ctx.divisi.token))).body.meta.total).toBe(1);
  });

  it('jumlah per status untuk tab: mengikuti scoping dan filter lain, mengabaikan filter status', async () => {
    const ctx = await setup();
    const draft = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx));
    const submitted = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx));
    await api().post(`/api/v1/requests/${submitted.body.data.id}/submit`).set(auth(ctx.divisi.token));
    const otherDivisi = await loginAs('divisi', { divisionId: ctx.other.id });
    await api().post('/api/v1/requests').set(auth(otherDivisi.token)).send(complete(ctx, { workshopId: ctx.otherWorkshop.id }));

    const mine = await api().get('/api/v1/requests?status=diajukan').set(auth(ctx.divisi.token));
    expect(mine.body.meta.total).toBe(1);
    expect(mine.body.meta.statusCounts).toEqual({ draft: 1, diajukan: 1 });
    expect((await api().get('/api/v1/requests').set(auth(ctx.hrd.token))).body.meta.statusCounts).toEqual({ draft: 2, diajukan: 1 });
    expect(draft.status).toBe(201);
  });

  it('tahap untuk tab HRD: isi, urutan, angka tab, filter area, serta kuota terisi dan pelamar menunggu (2026-12-29)', async () => {
    const ctx = await setup();
    const company = await companyId();
    const make = (nomor, status, extra = {}) => prisma.placementRequest.create({
      data: { nomor, status, companyId: company, divisionId: ctx.division.id, workshopId: ctx.workshop.id, picUserId: ctx.divisi.user.id, jumlah: 2, jenis: 'rutin', ...extra },
    });
    await make('REQ-A', 'disetujui');
    await make('REQ-B', 'diajukan', { divisionId: ctx.other.id, workshopId: ctx.otherWorkshop.id });
    await make('REQ-C', 'dibuka', { batasPendaftaran: new Date(addDays(T, -1)) });
    const late = await make('REQ-D', 'dibuka', { batasPendaftaran: new Date(addDays(T, -20)) });
    await make('REQ-E', 'ditolak');
    const school = await createSchool();
    const application = await prisma.application.create({ data: { noRegistrasi: 'APP-1', companyId: company, requestId: late.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@epkl.test', contactPhone: '0811' } });
    for (const [i, status] of ['pengajuan_masuk', 'interview', 'ditolak'].entries()) {
      await prisma.applicationStudent.create({ data: { applicationId: application.id, noRegistrasiPeserta: `P-${i}`, nama: `Siswa ${i}`, nisnNim: `00${i}`, email: `s${i}@epkl.test`, phone: '0812', majorId: ctx.major.id, status } });
    }
    const list = async (query) => (await api().get(`/api/v1/requests?sort=tahap&${query}`).set(auth(ctx.hrd.token))).body;
    const nomor = (body) => body.data.map((r) => r.nomor);

    const aksi = await list('tahap=aksi');
    expect(nomor(aksi)).toEqual(['REQ-B', 'REQ-A']);
    expect(aksi.meta.tahap).toEqual({ jumlah: { aksi: 2, dibuka: 2, divisi: 0, selesai: 1 }, cocok: null });
    const dibuka = await list('tahap=dibuka');
    expect(nomor(dibuka)).toEqual(['REQ-D', 'REQ-C']);
    expect(dibuka.data.map((r) => [r.terisi, r.pelamarMenunggu])).toEqual([[0, 2], [0, 0]]);
    expect(nomor(await list('tahap=aksi&status=disetujui'))).toEqual(['REQ-A']);
    expect(nomor(await list('tahap=aksi&area=ws%20mekanik'))).toEqual(['REQ-B']);
    // Angka tab tidak ikut saringan; `cocok` hanya mengikuti pencarian.
    const cari = await list(`tahap=aksi&search=perakitan&divisionId=${ctx.other.id}`);
    expect(cari.meta.total).toBe(0);
    expect(cari.meta.tahap).toEqual({ jumlah: { aksi: 2, dibuka: 2, divisi: 0, selesai: 1 }, cocok: { aksi: 1, dibuka: 2, divisi: 0, selesai: 1 } });
  });

  it('HRD tidak membuat pengajuan, Divisi tidak mereview, Sekolah tidak punya akses', async () => {
    const ctx = await setup();
    expect((await api().post('/api/v1/requests').set(auth(ctx.hrd.token)).send(complete(ctx))).status).toBe(403);
    const { body } = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx));
    expect((await api().post(`/api/v1/requests/${body.data.id}/review`).set(auth(ctx.divisi.token)).send({ keputusan: 'disetujui' })).status).toBe(403);
    const sekolah = await loginAs('pemohon');
    expect((await api().get('/api/v1/requests').set(auth(sekolah.token))).status).toBe(403);
  });
});

describe('nomor dokumen', () => {
  it('berurutan per jenis per tahun dan aman saat bersamaan', async () => {
    const numbers = await Promise.all(Array.from({ length: 10 }, () => prisma.$transaction((tx) => nextDocumentNumber(tx, 'REQ', 2030))));
    expect(new Set(numbers).size).toBe(10);
    expect(numbers.sort().at(-1)).toBe('REQ-2030-0010');
    expect(await prisma.$transaction((tx) => nextDocumentNumber(tx, 'REG', 2030))).toBe('REG-2030-0001');
    expect(await prisma.$transaction((tx) => nextDocumentNumber(tx, 'REQ', 2031))).toBe('REQ-2031-0001');
  });
});

describe('portal publik kuota', () => {
  async function openQuota(ctx, extra = {}) {
    const { body } = await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx, extra));
    await api().post(`/api/v1/requests/${body.data.id}/submit`).set(auth(ctx.divisi.token));
    await api().post(`/api/v1/requests/${body.data.id}/review`).set(auth(ctx.hrd.token)).send({ keputusan: 'disetujui' });
    await api().post(`/api/v1/requests/${body.data.id}/publish`).set(auth(ctx.hrd.token)).send({ batasPendaftaran: addDays(T, 10) });
    return body.data.id;
  }

  it('hanya menampilkan kuota dibuka yang belum lewat batas, tanpa data internal', async () => {
    const ctx = await setup();
    const open = await openQuota(ctx);
    const closed = await openQuota(ctx);
    await prisma.placementRequest.update({ where: { id: closed }, data: { batasPendaftaran: new Date(`${addDays(T, -1)}T00:00:00Z`) } });
    await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx));

    const res = await api().get('/api/v1/public/quotas');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    const quota = res.body.data[0];
    expect(Object.keys(quota).sort()).toEqual([
      'batasPendaftaran', 'company', 'division', 'id', 'jumlah', 'kompetensiKeahlian', 'majors', 'periodeMulai', 'periodeSelesai', 'persyaratan',
      'sasaran', 'sisa', 'workshop',
    ]);
    expect(quota).toMatchObject({ id: open, division: { name: 'Produksi' }, workshop: { name: 'WS Perakitan' }, jumlah: 3, sisa: 3 });
    expect(JSON.stringify(res.body)).not.toMatch(/REQ-|alasan|pic|Pengganti peserta/);

    expect((await api().get(`/api/v1/public/quotas/${open}`)).status).toBe(200);
    expect((await api().get(`/api/v1/public/quotas/${closed}`)).status).toBe(404);
  });

  // Isi lowongan: kompetensi keahlian sertifikat, kontak HRD, dan profil perusahaan. Tugas dan kompetensi kebutuhan tidak
  // lagi diisi maupun dikirim (2026-11-17).
  it('detail lowongan publik membawa kompetensi keahlian, kontak HRD, dan profil serta fasilitas perusahaan', async () => {
    const ctx = await setup();
    await prisma.workshop.update({ where: { id: ctx.workshop.id }, data: { kompetensiKeahlian: 'Operator Perakitan' } });
    await prisma.setting.create({ data: { key: 'hrd_contact', companyId: await companyId('dtech'), value: { email: 'hrd@uji.test', phone: '0298-123' } } });
    await prisma.company.update({ where: { kode: 'dtech' }, data: { tentang: 'Produsen komponen.', fasilitasPkl: 'Makan siang\nSertifikat' } });
    const id = await openQuota(ctx);
    const res = await api().get(`/api/v1/public/quotas/${id}`);
    expect(res.body.data).toMatchObject({ kompetensiKeahlian: 'Operator Perakitan', kontakHrd: { email: 'hrd@uji.test', phone: '0298-123' } });
    expect(res.body.data).not.toHaveProperty('tugas');
    expect(res.body.data).not.toHaveProperty('kompetensi');
    // Kaki halaman publik (satu beranda untuk semua perusahaan) memuat kontak HRD setiap perusahaan dengan namanya
    // (2026-11-16); perusahaan tanpa kontak tidak tampil. Detail lowongan hanya memuat kontak perusahaan lowongannya.
    expect((await api().get('/api/v1/public/contact')).body.data).toEqual([
      { kode: 'dtech', nama: 'PT DTech Inovasi Indonesia', namaSingkat: 'DTECH', email: 'hrd@uji.test', phone: '0298-123' },
    ]);
    await prisma.setting.create({ data: { key: 'hrd_contact', companyId: await companyId('bmi'), value: { email: 'hrd-bmi@uji.test', phone: null } } });
    expect((await api().get('/api/v1/public/contact')).body.data.map((c) => [c.namaSingkat, c.email])).toEqual([['DTECH', 'hrd@uji.test'], ['BMI', 'hrd-bmi@uji.test']]);
    expect((await api().get(`/api/v1/public/quotas/${id}`)).body.data.kontakHrd).toEqual({ email: 'hrd@uji.test', phone: '0298-123' });
    const companies = await api().get('/api/v1/public/companies');
    expect(companies.body.data.find((c) => c.kode === 'dtech')).toMatchObject({ tentang: 'Produsen komponen.', fasilitasPkl: 'Makan siang\nSertifikat' });
    await prisma.company.update({ where: { kode: 'dtech' }, data: { tentang: null, fasilitasPkl: null } });
  });

  it('kuota yang kursinya habis tidak tampil walau statusnya masih dibuka', async () => {
    const ctx = await setup();
    const full = await openQuota(ctx, { jumlah: 1 });
    const open = await openQuota(ctx);
    // Peserta dibuat langsung tanpa lewat penerimaan, jadi status kuota sengaja tetap `dibuka`.
    const school = await createSchool();
    const surat = await createFile('surat_pengajuan');
    const application = await prisma.application.create({
      data: {
        noRegistrasi: 'REG-2099-0001', requestId: full, schoolId: school.id, source: 'sekolah', contactName: 'x', contactEmail: 'x@uji.test',
        contactPhone: '0811', suratPengajuanFileId: surat.id,
        students: { create: [{ noRegistrasiPeserta: 'REG-2099-0001-01', nama: 'Penuh', majorId: ctx.major.id, nisnNim: '0011223344', email: 'penuh@uji.test', phone: '0811', status: 'diterima' }] },
      },
      include: { students: true },
    });
    await prisma.participant.create({
      data: {
        kodePeserta: 'PKL-2099-0001', applicationStudentId: application.students[0].id, requestId: full, nama: 'Penuh', schoolId: school.id,
        majorId: ctx.major.id, nisnNim: '0011223344', email: 'penuh@uji.test', tanggalMasuk: new Date(), tanggalSelesai: new Date(),
        divisionId: ctx.division.id, status: 'menunggu_data',
      },
    });
    expect((await prisma.placementRequest.findUnique({ where: { id: full } })).status).toBe('dibuka');
    const res = await api().get('/api/v1/public/quotas');
    expect(res.body.data.map((q) => q.id)).toEqual([open]);
    expect(res.body.meta.total).toBe(1);
    expect((await api().get(`/api/v1/public/quotas/${full}`)).status).toBe(404);
  });

  it('daftar divisi publik: hanya yang aktif, kegiatan per baris, jumlah kuota dibuka, tanpa data internal', async () => {
    const ctx = await setup();
    await prisma.division.update({ where: { id: ctx.division.id }, data: { deskripsi: 'Merakit produk.' } });
    await prisma.workshop.update({ where: { id: ctx.workshop.id }, data: { kegiatan: 'Merakit rangka\n\n  Mencatat hasil  ' } });
    await prisma.workshop.create({ data: { divisionId: ctx.division.id, name: 'WS Lama', isActive: false } });
    await prisma.division.create({ data: { name: 'Divisi Lama', isActive: false } });
    await openQuota(ctx);
    await api().post('/api/v1/requests').set(auth(ctx.divisi.token)).send(complete(ctx));

    const res = await api().get('/api/v1/public/divisions');
    expect(res.status).toBe(200);
    const dtech = { kode: 'dtech', nama: 'PT DTech Inovasi Indonesia', namaSingkat: 'DTECH', tema: 'biru' };
    expect(res.body.data).toEqual([
      { id: ctx.other.id, company: dtech, name: 'Maintenance', deskripsi: null, kuotaDibuka: 0, workshops: [{ id: ctx.otherWorkshop.id, name: 'WS Mekanik', kegiatan: [] }] },
      {
        id: ctx.division.id, company: dtech, name: 'Produksi', deskripsi: 'Merakit produk.', kuotaDibuka: 1,
        workshops: [{ id: ctx.workshop.id, name: 'WS Perakitan', kegiatan: ['Merakit rangka', 'Mencatat hasil'] }],
      },
    ]);
    expect(JSON.stringify(res.body)).not.toMatch(/pic|alasan|createdBy/);
  });

  it('identitas perusahaan publik tanpa data penanda tangan', async () => {
    const res = await api().get('/api/v1/public/company');
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data).sort()).toEqual(['address', 'city', 'kode', 'mapsUrl', 'namaSingkat', 'name', 'tema']);
    expect(res.body.data.name).toBe('PT DTech Inovasi Indonesia');
  });

  it('filter jurusan dan divisi, serta pilihan filter dari kuota yang dibuka', async () => {
    const ctx = await setup();
    await openQuota(ctx, { majorIds: [ctx.major.id] });
    await openQuota(ctx, { majorIds: [ctx.major2.id] });
    expect((await api().get(`/api/v1/public/quotas?majorId=${ctx.major2.id}`)).body.meta.total).toBe(1);
    expect((await api().get(`/api/v1/public/quotas?divisionId=${ctx.other.id}`)).body.meta.total).toBe(0);
    expect((await api().get('/api/v1/public/quotas?search=elektro')).body.meta.total).toBe(1);
    const filters = await api().get('/api/v1/public/quotas/filters');
    expect(filters.body.data).toEqual({
      divisions: [{ id: ctx.division.id, name: 'Produksi', company: 'PT DTech Inovasi Indonesia', companyKode: 'dtech' }],
      majors: [{ id: ctx.major2.id, name: 'Teknik Elektro' }, { id: ctx.major.id, name: 'Teknik Mesin' }],
    });
  });
});
