import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createSchool, createUser, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

let seq = 0;
async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const other = await prisma.division.create({ data: { name: 'Maintenance' } });
  const pic = await createUser('divisi', { divisionId: division.id, email: 'pic@uji.test' });
  await createUser('hrd', { email: 'hrd@uji.test' });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool({ name: 'SMK Nurturing' });
  const surat = await createFile('surat_pengajuan');
  const quota = await prisma.placementRequest.create({ data: { nomor: 'REQ-2099-7', divisionId: division.id, picUserId: pic.id, jumlah: 9, jenis: 'rutin', status: 'dibuka', alasan: 'x' } });
  async function participant({ status = 'aktif', divisionId = division.id, nama = 'Peserta' } = {}) {
    seq += 1;
    const app = await prisma.application.create({
      data: {
        noRegistrasi: `REG-2099-${seq}`, requestId: quota.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
        students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama, majorId: major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, phone: '0812', status: 'diterima' }] },
      },
      include: { students: true },
    });
    return prisma.participant.create({
      data: {
        kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, applicationStudentId: app.students[0].id, requestId: quota.id, nama, schoolId: school.id, majorId: major.id,
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(addDays(T, -30)), tanggalSelesai: d(addDays(T, 60)), divisionId, status,
      },
    });
  }
  const divisi = await loginAs('divisi', { divisionId: division.id });
  const hrd = await loginAs('hrd');
  const pemohon = await loginAs('pemohon', { schoolId: school.id });
  return { division, other, participant, divisi, hrd, pemohon };
}

const laporan = { kategori: 'absensi', tanggalKejadian: T, kronologi: 'Tidak hadir tiga hari berturut-turut tanpa izin ke pembimbing.' };
const jadwal = { tanggal: addDays(T, 2), waktu: '09:00', lokasi: 'Ruang HRD Gedung A', kontakHrd: 'Bu Ani, 0812-0000-1111' };
const report = (ctx, token, body) => api().post('/api/v1/nurturings').set(auth(token)).send(body);
const act = (ctx, id, action, body = {}) => api().post(`/api/v1/nurturings/${id}/${action}`).set(auth(ctx.hrd.token)).send(body);
const outbox = (recipient, subject) => prisma.notificationOutbox.findMany({ where: { recipient, subject: { contains: subject }, channel: 'email' } });

describe('nurturing (review klien butir 6)', () => {
  it('Divisi melaporkan pelanggaran peserta Aktif di divisinya, dan HRD diberi tahu', async () => {
    const ctx = await setup();
    const p = await ctx.participant({ nama: 'Andi' });
    const lain = await ctx.participant({ divisionId: ctx.other.id });
    const belum = await ctx.participant({ status: 'data_lengkap' });

    expect((await report(ctx, ctx.divisi.token, { ...laporan, participantId: lain.id })).body.error.details[0].field).toBe('participantId');
    expect((await report(ctx, ctx.divisi.token, { ...laporan, participantId: belum.id })).body.error.details[0].field).toBe('participantId');
    expect((await report(ctx, ctx.divisi.token, { ...laporan, participantId: p.id, tanggalKejadian: addDays(T, 1) })).body.error.details[0].field).toBe('tanggalKejadian');

    const res = await report(ctx, ctx.divisi.token, { ...laporan, participantId: p.id });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'dilaporkan', kategori: 'absensi', participant: { nama: 'Andi' }, reporter: { role: 'divisi' } });
    const [mail] = await outbox('hrd@uji.test', 'Laporan nurturing');
    // Pelapor disebut dengan nama dan divisinya; kategori berhuruf besar seperti di aplikasi; sekolah dan penempatan ikut.
    expect(mail.body).toContain(`${ctx.divisi.user.name} (Divisi Produksi) melaporkan pelanggaran peserta PKL berikut.`);
    expect(mail.body).toContain(`Peserta: Andi (${p.kodePeserta})\nSekolah/kampus: SMK Nurturing\nPenempatan: Produksi\nKategori: Absensi`);
    expect(mail.body).toContain(`/nurturing/${res.body.data.id}`);

    // Laporan dari admin tertulis atas nama admin itu, bukan "HRD".
    const admin = await loginAs('admin');
    await report(ctx, admin.token, { ...laporan, participantId: p.id });
    const fromAdmin = await outbox('hrd@uji.test', 'Laporan nurturing');
    expect(fromAdmin.some((m) => m.body.includes(`${admin.user.name} (Admin) melaporkan`))).toBe(true);
    expect(fromAdmin.some((m) => m.body.includes('\nHRD melaporkan'))).toBe(false);
  });

  it('HRD memanggil siswa, mencatat hasil, dan hanya HRD yang bisa menindaklanjuti', async () => {
    const ctx = await setup();
    const p = await ctx.participant({ nama: 'Budi' });
    const { id } = (await report(ctx, ctx.hrd.token, { ...laporan, participantId: p.id })).body.data;

    expect((await api().post(`/api/v1/nurturings/${id}/schedule`).set(auth(ctx.divisi.token)).send(jadwal)).status).toBe(403);
    expect((await act(ctx, id, 'complete', { hasil: 'sp1', catatan: 'Belum dipanggil.' })).status).toBe(409);
    expect((await act(ctx, id, 'schedule', { ...jadwal, tanggal: addDays(T, -1) })).body.error.details[0].field).toBe('tanggal');

    const scheduled = await act(ctx, id, 'schedule', jadwal);
    expect(scheduled.body.data).toMatchObject({ status: 'dijadwalkan', tanggal: jadwal.tanggal, waktu: '09:00', lokasi: 'Ruang HRD Gedung A' });
    const [call] = await outbox(p.email, 'Panggilan nurturing');
    expect(call.body).toContain('09:00');
    expect(call.body).toContain('Ruang HRD Gedung A');
    await act(ctx, id, 'schedule', { ...jadwal, waktu: '13:30' });
    expect(await outbox(p.email, 'Panggilan nurturing')).toHaveLength(2);

    expect((await act(ctx, id, 'complete', { catatan: 'Tanpa hasil.' })).body.error.details[0].field).toBe('hasil');
    const done = await act(ctx, id, 'complete', { hasil: 'sp1', catatan: 'Siswa berjanji hadir tepat waktu. SP 1 diajukan di DBIS.' });
    expect(done.body.data).toMatchObject({ status: 'selesai', hasil: 'sp1', completer: { id: ctx.hrd.user.id } });
    expect(await prisma.auditLog.count({ where: { entity: 'nurturings', entityId: id } })).toBe(4);
    expect((await act(ctx, id, 'cancel', { alasan: 'Salah peserta.' })).status).toBe(409);
  });

  // Ubah laporan (permintaan pengguna 2026-11-11).
  it('pelapor dan HRD bisa mengubah laporan yang belum selesai; Divisi lain tidak; perubahan tercatat di audit log', async () => {
    const ctx = await setup();
    const p = await ctx.participant();
    const { id } = (await report(ctx, ctx.divisi.token, { ...laporan, participantId: p.id })).body.data;
    const edit = (token, body) => api().patch(`/api/v1/nurturings/${id}`).set(auth(token)).send(body);
    const ubah = { kategori: 'kedisiplinan', tanggalKejadian: addDays(T, -1), kronologi: 'Datang terlambat dua jam dan meninggalkan area kerja tanpa izin.' };

    const res = await edit(ctx.divisi.token, ubah);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ ...ubah, status: 'dilaporkan', participant: { id: p.id } });
    const log = await prisma.auditLog.findFirst({ where: { entity: 'nurturings', entityId: id, action: 'update' } });
    expect(log.oldValue).toEqual({ kategori: 'absensi', tanggalKejadian: T, kronologi: laporan.kronologi });
    expect(log.newValue).toEqual(ubah);

    expect((await edit(ctx.divisi.token, { ...ubah, tanggalKejadian: addDays(T, 1) })).body.error.details[0].field).toBe('tanggalKejadian');
    expect((await edit(ctx.divisi.token, { ...ubah, kronologi: 'pendek' })).body.error.details[0].field).toBe('kronologi');
    // Satu penempatan hanya punya satu PIC (2026-11-14), jadi "rekan" kini PIC workshop lain di divisi yang sama: laporan
    // peserta yang bukan di workshopnya tidak terjangkau sama sekali.
    const wsLain = await prisma.workshop.create({ data: { divisionId: ctx.division.id, name: 'WS Lain' } });
    const rekan = await loginAs('divisi', { divisionId: ctx.division.id, workshopId: wsLain.id });
    expect((await edit(rekan.token, ubah)).status).toBe(404);
    const lain = await loginAs('divisi', { divisionId: ctx.other.id });
    expect((await edit(lain.token, ubah)).status).toBe(404);

    // HRD tetap bisa mengubah setelah dijadwalkan; tanpa perubahan tidak menambah catatan audit.
    await act(ctx, id, 'schedule', jadwal);
    expect((await edit(ctx.hrd.token, { ...ubah, kategori: 'sikap_etika' })).body.data).toMatchObject({ kategori: 'sikap_etika', status: 'dijadwalkan' });
    await edit(ctx.hrd.token, { ...ubah, kategori: 'sikap_etika' });
    expect(await prisma.auditLog.count({ where: { entity: 'nurturings', entityId: id, action: 'update' } })).toBe(2);

    await act(ctx, id, 'complete', { hasil: 'pembinaan', catatan: 'Sudah dibina dan berjanji tidak mengulangi.' });
    const done = await edit(ctx.hrd.token, ubah);
    expect(done.status).toBe(409);
    expect(done.body.message).toBe('Laporan yang sudah selesai atau dibatalkan tidak bisa diubah.');
  });

  it('membatalkan laporan yang sudah dijadwalkan memberi tahu siswa', async () => {
    const ctx = await setup();
    const p = await ctx.participant();
    const { id } = (await report(ctx, ctx.divisi.token, { ...laporan, participantId: p.id })).body.data;
    await act(ctx, id, 'schedule', jadwal);
    expect((await act(ctx, id, 'cancel', {})).body.error.details[0].field).toBe('alasan');
    const cancelled = await act(ctx, id, 'cancel', { alasan: 'Ternyata izin sudah disetujui pembimbing.' });
    expect(cancelled.body.data).toMatchObject({ status: 'dibatalkan', cancelReason: 'Ternyata izin sudah disetujui pembimbing.' });
    expect(await outbox(p.email, 'Nurturing DTECH dibatalkan')).toHaveLength(1);
  });

  it('Divisi hanya melihat nurturing divisinya; daftar membawa jumlah per status', async () => {
    const ctx = await setup();
    const mine = await ctx.participant({ nama: 'Milik Divisi' });
    const theirs = await ctx.participant({ nama: 'Divisi Lain', divisionId: ctx.other.id });
    await report(ctx, ctx.hrd.token, { ...laporan, participantId: mine.id });
    const other = (await report(ctx, ctx.hrd.token, { ...laporan, participantId: theirs.id })).body.data;
    await act(ctx, other.id, 'schedule', jadwal);

    const forDivisi = await api().get('/api/v1/nurturings').set(auth(ctx.divisi.token));
    expect(forDivisi.body.data.map((n) => n.participant.nama)).toEqual(['Milik Divisi']);
    expect((await api().get(`/api/v1/nurturings/${other.id}`).set(auth(ctx.divisi.token))).status).toBe(404);
    const forHrd = await api().get('/api/v1/nurturings').set(auth(ctx.hrd.token));
    expect(forHrd.body.meta.statusCounts).toMatchObject({ dilaporkan: 1, dijadwalkan: 1 });
    expect((await api().get('/api/v1/nurturings?status=dijadwalkan').set(auth(ctx.hrd.token))).body.data).toHaveLength(1);
    expect((await api().get('/api/v1/nurturings').set(auth(ctx.pemohon.token))).status).toBe(403);
  });

  it('hasil Dikembalikan langsung mengakhiri PKL dan membuat draft surat pengembalian sesuai kategori laporan', async () => {
    const ctx = await setup();
    const p = await ctx.participant({ nama: 'Dodi' });
    const { id } = (await report(ctx, ctx.divisi.token, { ...laporan, kategori: 'kedisiplinan', participantId: p.id })).body.data;
    await act(ctx, id, 'schedule', jadwal);
    const done = await act(ctx, id, 'complete', { hasil: 'dikembalikan', catatan: 'Dikembalikan ke sekolah.' });
    expect(done.status).toBe(200);
    expect(done.body.data).toMatchObject({ status: 'selesai', hasil: 'dikembalikan', participant: { status: 'dikembalikan' } });
    const letter = await prisma.letter.findFirst({ where: { participantId: p.id } });
    expect(letter).toMatchObject({ type: 'pengembalian_pelanggaran', status: 'draft' });
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: p.id, action: 'status' } });
    expect(log).toMatchObject({ newValue: { status: 'dikembalikan', jenis: 'pelanggaran', kategori: 'kedisiplinan' }, reason: 'Dikembalikan ke sekolah.' });
  });

  it('hasil lain tidak mengubah status; Dikembalikan lama diakhiri saat server menyala', async () => {
    const ctx = await setup();
    const { endReturnedParticipants } = await import('../src/modules/nurturings/nurturings.service.js');
    const a = await ctx.participant({ nama: 'Eka' });
    const b = await ctx.participant({ nama: 'Fani' });
    const mundur = await ctx.participant({ nama: 'Gita' });
    const ids = [];
    for (const p of [a, b, mundur]) {
      const { id } = (await report(ctx, ctx.divisi.token, { ...laporan, participantId: p.id })).body.data;
      await act(ctx, id, 'schedule', jadwal);
      ids.push(id);
    }
    await act(ctx, ids[0], 'complete', { hasil: 'sp1', catatan: 'SP 1 diajukan di DBIS.' });
    expect((await prisma.participant.findUnique({ where: { id: a.id } })).status).toBe('aktif');
    // Data lama: hasil Dikembalikan tercatat tanpa mengakhiri PKL.
    for (const id of ids.slice(1)) await prisma.nurturing.update({ where: { id }, data: { status: 'selesai', hasil: 'dikembalikan', catatan: 'Dikembalikan karena absensi.', completedAt: new Date() } });
    await prisma.participant.update({ where: { id: mundur.id }, data: { status: 'mengundurkan_diri' } });
    expect(await endReturnedParticipants()).toEqual({ ended: 1 });
    expect((await prisma.participant.findUnique({ where: { id: b.id } })).status).toBe('dikembalikan');
    expect((await prisma.participant.findUnique({ where: { id: mundur.id } })).status).toBe('mengundurkan_diri');
    expect(await prisma.letter.findFirst({ where: { participantId: b.id } })).toMatchObject({ type: 'pengembalian_pelanggaran', status: 'draft' });
    expect((await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: b.id, action: 'status' } })).reason).toBe('Dikembalikan karena absensi.');
    expect(await endReturnedParticipants()).toEqual({ ended: 0 });
  });

  it('instansi melihat nurturing yang selesai di Monitoring siswa, tanpa kronologi', async () => {
    const ctx = await setup();
    const p = await ctx.participant({ nama: 'Cici' });
    const { id } = (await report(ctx, ctx.divisi.token, { ...laporan, participantId: p.id })).body.data;
    await report(ctx, ctx.divisi.token, { ...laporan, kategori: 'k3', participantId: p.id });
    await act(ctx, id, 'schedule', jadwal);
    await act(ctx, id, 'complete', { hasil: 'pembinaan', catatan: 'Sudah dibina, absensi membaik.' });

    const res = await api().get(`/api/v1/my/students/${p.id}/activity`).set(auth(ctx.pemohon.token));
    expect(res.status).toBe(200);
    expect(res.body.data.nurturing).toEqual([{ id, tanggal: jadwal.tanggal, kategori: 'absensi', hasil: 'pembinaan', catatan: 'Sudah dibina, absensi membaik.' }]);
    expect(JSON.stringify(res.body.data)).not.toContain('Tidak hadir tiga hari');
  });

  it('kandidat laporan: Divisi hanya peserta Aktif di divisinya; pencarian per kata', async () => {
    const ctx = await setup();
    await ctx.participant({ nama: 'Aktif Sendiri' });
    await ctx.participant({ nama: 'Aktif Lain', divisionId: ctx.other.id });
    await ctx.participant({ nama: 'Belum Mulai', status: 'siap_mulai' });
    const res = await api().get('/api/v1/nurturings/candidates').set(auth(ctx.divisi.token));
    expect(res.body.data.map((p) => p.nama)).toEqual(['Aktif Sendiri']);
    expect((await api().get('/api/v1/nurturings/candidates?search=lain').set(auth(ctx.hrd.token))).body.data.map((p) => p.nama)).toEqual(['Aktif Lain']);
    // Pencarian per kata, urutan bebas.
    const cari = async (q) => (await api().get(`/api/v1/nurturings/candidates?search=${encodeURIComponent(q)}`).set(auth(ctx.hrd.token))).body.data.map((p) => p.nama);
    expect(await cari('lain aktif')).toEqual(['Aktif Lain']);
    expect(await cari('aktif')).toEqual(['Aktif Lain', 'Aktif Sendiri']);
    expect(await cari('lain sendiri')).toEqual([]);
  });
});
