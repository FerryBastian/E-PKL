import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createMou, createSchool, createUser, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

let seq = 0;
async function base() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const pic = await createUser('divisi', { divisionId: division.id, email: 'pic@uji.test' });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool({ name: 'SMK Pantau' });
  const surat = await createFile('surat_pengajuan');
  const request = (status, jumlah = 10) => prisma.placementRequest.create({
    data: { nomor: `REQ-2099-${++seq}`, divisionId: division.id, picUserId: pic.id, jumlah, jenis: 'rutin', status, alasan: 'x', batasPendaftaran: d(addDays(T, 5)) },
  });
  async function participant(req, { status = 'aktif', selesai = addDays(T, 60), nama } = {}) {
    seq += 1;
    const app = await prisma.application.create({
      data: {
        noRegistrasi: `REG-2099-${seq}`, requestId: req.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
        students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama: nama ?? `Peserta ${seq}`, majorId: major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, phone: '0812', status: 'diterima' }] },
      },
      include: { students: true },
    });
    return prisma.participant.create({
      data: {
        kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, applicationStudentId: app.students[0].id, requestId: req.id, nama: nama ?? `Peserta ${seq}`, schoolId: school.id, majorId: major.id,
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(addDays(T, -30)), tanggalSelesai: d(selesai), divisionId: division.id, status,
      },
    });
  }
  const document = async (participantId, type, status) => prisma.participantDocument.create({ data: { participantId, type, status, fileId: (await createFile('dokumen_peserta')).id } });
  return { division, school, request, participant, document };
}

describe('ringkasan dashboard', () => {
  it('hanya admin dan HRD yang bisa membuka', async () => {
    const divisi = await loginAs('divisi');
    const sekolah = await loginAs('pemohon');
    expect((await api().get('/api/v1/dashboard/summary').set(auth(divisi.token))).status).toBe(403);
    expect((await api().get('/api/v1/dashboard/summary').set(auth(sekolah.token))).status).toBe(403);
    expect((await api().get('/api/v1/dashboard/summary')).status).toBe(401);
  });

  it('angka dihitung dari data: kuota, status, akan selesai, dokumen, MOU, dan notifikasi gagal', async () => {
    const ctx = await base();
    const open1 = await ctx.request('dibuka', 10);
    await ctx.request('dibuka', 5);
    await ctx.request('diajukan');
    await ctx.request('draft');
    const done = await ctx.request('terpenuhi', 2);

    await ctx.participant(open1, { selesai: addDays(T, 3), nama: 'Paling Dekat' });
    await ctx.participant(open1, { status: 'siap_mulai', selesai: addDays(T, 30), nama: 'Batas 30' });
    await ctx.participant(open1, { selesai: addDays(T, 31), nama: 'Lewat 30' });
    await ctx.participant(open1, { status: 'selesai', selesai: addDays(T, 10), nama: 'Sudah selesai' });
    const tunggu1 = await ctx.participant(done, { status: 'menunggu_data' });
    const tunggu2 = await ctx.participant(done, { status: 'menunggu_data' });
    await ctx.document(tunggu1.id, 'kartu_pelajar', 'diunggah');
    await ctx.document(tunggu1.id, 'kk', 'ditolak');
    await ctx.document(tunggu2.id, 'kartu_pelajar', 'terverifikasi');
    await ctx.document(tunggu2.id, 'kk', 'terverifikasi');
    // Surat pernyataan juga dokumen wajib (review klien butir 7).
    await ctx.document(tunggu1.id, 'surat_pernyataan', 'diunggah');
    await ctx.document(tunggu2.id, 'surat_pernyataan', 'terverifikasi');

    await createMou(ctx.school.id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, 45), nomor: 'MOU/45' });
    await createMou((await createSchool()).id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, 200), nomor: 'MOU/200' });
    await prisma.notificationOutbox.create({ data: { channel: 'email', recipient: 'a@uji.test', subject: 'Gagal', body: 'rahasia', status: 'failed', attempts: 3, lastError: 'SMTP menolak koneksi' } });
    await prisma.notificationOutbox.create({ data: { channel: 'email', recipient: 'b@uji.test', subject: 'Antre', body: 'x' } });

    const hrd = await loginAs('hrd');
    const res = await api().get('/api/v1/dashboard/summary').set(auth(hrd.token));
    expect(res.status).toBe(200);
    const s = res.body.data;
    expect(s.tanggal).toBe(T);
    // Terisi = semua peserta dari pengajuan yang masih dibuka (4 dari pengajuan pertama).
    expect(s.kuota).toMatchObject({ pengajuan: 2, jumlah: 15, terisi: 4, sisa: 11 });
    expect(s.kuota.items.map((r) => [r.jumlah, r.terisi])).toEqual([[10, 4], [5, 0]]);
    expect(s.kebutuhan).toContainEqual({ status: 'dibuka', total: 2 });
    expect(s.kebutuhan).toContainEqual({ status: 'perlu_revisi', total: 0 });
    expect(s.kebutuhan).toHaveLength(7);
    expect(s.peserta).toContainEqual({ status: 'aktif', total: 2 });
    expect(s.peserta).toContainEqual({ status: 'menunggu_data', total: 2 });
    expect(s.akanSelesai.total).toBe(2);
    expect(s.akanSelesai.items.map((p) => [p.nama, p.sisaHari])).toEqual([['Paling Dekat', 3], ['Batas 30', 30]]);
    expect(s.dokumen).toEqual({ menungguData: 2, belumUnggah: 0, menungguVerifikasi: 1, ditolak: 1 });
    expect(s.mou.items.map((m) => m.nomor)).toEqual(['MOU/45']);
    expect(s.notifikasi).toMatchObject({ gagal: 1, tertunda: 1 });
    expect(s.notifikasi.items[0]).toMatchObject({ subject: 'Gagal', lastError: 'SMTP menolak koneksi' });
    // Isi email tidak ikut dikirim ke dashboard karena bisa memuat tautan token.
    expect(s.notifikasi.items[0].body).toBeUndefined();
  });

  it('peserta yang belum mengunggah dokumen wajib terhitung belum unggah', async () => {
    const ctx = await base();
    const req = await ctx.request('terpenuhi');
    const p = await ctx.participant(req, { status: 'menunggu_data' });
    await ctx.document(p.id, 'kartu_pelajar', 'diunggah');
    await ctx.participant(req, { status: 'menunggu_data' });
    const hrd = await loginAs('hrd');
    const { dokumen } = (await api().get('/api/v1/dashboard/summary').set(auth(hrd.token))).body.data;
    expect(dokumen).toMatchObject({ menungguData: 2, belumUnggah: 2, menungguVerifikasi: 1 });
  });
});

describe('audit log', () => {
  it('filter rentang tanggal memakai hari penuh dalam zona aplikasi', async () => {
    const admin = await loginAs('admin');
    const at = (s) => new Date(s);
    await prisma.auditLog.createMany({
      data: [
        { entity: 'participants', action: 'status', createdAt: at('2099-03-09T23:59:00+07:00') },
        { entity: 'participants', action: 'status', createdAt: at('2099-03-10T00:00:00+07:00') },
        { entity: 'mou', action: 'expire', createdAt: at('2099-03-11T23:59:59+07:00') },
        { entity: 'mou', action: 'expire', createdAt: at('2099-03-12T00:00:00+07:00') },
      ],
    });
    const list = async (q) => (await api().get(`/api/v1/audit-logs?${q}`).set(auth(admin.token))).body;
    expect((await list('from=2099-03-10&to=2099-03-11')).meta.total).toBe(2);
    expect((await list('from=2099-03-10&to=2099-03-11&entity=mou')).data.map((r) => r.action)).toEqual(['expire']);
    const bad = await list('from=2099-03-11&to=2099-03-10');
    expect(bad.error.details).toContainEqual({ field: 'to', message: 'Tanggal akhir harus sama dengan atau setelah tanggal awal.' });
  });
});
