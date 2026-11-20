import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createSchool, createUser, loginAs, resetDb } from './helpers.js';

// HRD mendaftarkan pelamar di program yang sudah ditutup; kuota ditambah satu khusus untuknya (persetujuan klien 2026-11-20).
const T = today();
const YEAR = T.slice(0, 4);
const d = (s) => new Date(`${s}T00:00:00Z`);
const future = () => new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
beforeEach(resetDb);

async function setup({ jumlah = 1, batas = addDays(T, 10) } = {}) {
  const division = await prisma.division.create({ data: { name: 'Assembly' } });
  const workshop = await prisma.workshop.create({ data: { divisionId: division.id, name: 'Workshop Bener' } });
  const pic = await createUser('divisi', { divisionId: division.id });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const quota = await prisma.placementRequest.create({
    data: {
      nomor: 'REQ-2099-0001', divisionId: division.id, workshopId: workshop.id, picUserId: pic.id, jumlah, jenis: 'rutin', status: 'dibuka', alasan: 'x',
      periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 200)), batasPendaftaran: d(batas), majors: { create: [{ majorId: major.id }] },
    },
  });
  const school = await createSchool({ name: 'SMK Asal' });
  const surat = await createFile('surat_pengajuan');
  const application = await prisma.application.create({
    data: {
      noRegistrasi: `REG-${YEAR}-0900`, requestId: quota.id, schoolId: school.id, source: 'sekolah', contactName: 'Bu Guru', contactEmail: 'guru@smk.test',
      contactPhone: '0811', suratPengajuanFileId: surat.id,
      students: {
        create: [1, 2].map((i) => ({ noRegistrasiPeserta: `REG-${YEAR}-0900-0${i}`, nama: `Siswa ${i}`, majorId: major.id, nisnNim: `00000000${i}`, email: `siswa${i}@uji.test`, phone: '0812' })),
      },
    },
    include: { students: { orderBy: { id: 'asc' } } },
  });
  const hrd = await loginAs('hrd');
  const divisi = await loginAs('divisi', { divisionId: division.id });
  return { division, workshop, major, quota, school, students: application.students, hrd, divisi };
}
const schedule = (ctx, id) => api().post(`/api/v1/application-students/${id}/interviews`).set(auth(ctx.hrd.token)).send({ scheduledAt: future(), zoomUrl: 'https://zoom.us/j/123456789' });
const accept = async (ctx, id) => {
  await schedule(ctx, id);
  return api().post(`/api/v1/application-students/${id}/accept`).set(auth(ctx.hrd.token))
    .send({ divisionId: ctx.division.id, workshopId: ctx.workshop.id, tanggalMasuk: addDays(T, 30), tanggalSelesai: addDays(T, 200) });
};
async function register(ctx, extra = {}, token = ctx.hrd.token) {
  const surat = (await api().post('/api/v1/files').set(auth(token)).field('category', 'surat_pengajuan').attach('file', png, 'surat.png')).body.data;
  return api().post(`/api/v1/requests/${ctx.quota.id}/pelamar`).set(auth(token)).send({
    nama: 'Dimas Pratama', schoolId: ctx.school.id, majorId: ctx.major.id, nisnNim: '0099887766', email: 'dimas@uji.test', phone: '081299998888', suratFileId: surat?.id, ...extra,
  });
}
const jumlah = async (ctx) => (await prisma.placementRequest.findUnique({ where: { id: ctx.quota.id } })).jumlah;

describe('HRD mendaftarkan pelamar di program yang sudah ditutup', () => {
  it('program Terpenuhi: kuota bertambah satu, pelamar menempuh tahapan biasa dan bisa diterima; pelamar lain tetap tidak', async () => {
    const ctx = await setup();
    // Program yang masih menerima pendaftaran tidak memakai jalur ini.
    expect((await register(ctx)).body.error.code).toBe('QUOTA_OPEN');
    expect((await accept(ctx, ctx.students[0].id)).status).toBe(200);
    expect((await prisma.placementRequest.findUnique({ where: { id: ctx.quota.id } })).status).toBe('terpenuhi');
    expect((await register(ctx, {}, ctx.divisi.token)).status).toBe(403);
    expect((await register(ctx, { majorId: 9999 })).body.error.details[0].field).toBe('majorId');

    const res = await register(ctx);
    expect(res.status).toBe(201);
    expect(res.body.message).toBe(`Dimas Pratama didaftarkan dengan nomor ${res.body.data.students[0].noRegistrasiPeserta}.`);
    expect(await jumlah(ctx)).toBe(2);
    // Program tetap tertutup dan tidak tampil di portal.
    expect((await prisma.placementRequest.findUnique({ where: { id: ctx.quota.id } })).status).toBe('terpenuhi');
    expect((await api().get('/api/v1/public/quotas')).body.data.map((q) => q.id)).not.toContain(ctx.quota.id);
    // Pelamar mendapat tautan cek status seperti pelamar lain; kontak pengajuan memakai pelamar karena sekolahnya tanpa kontak.
    expect(await prisma.notificationOutbox.count({ where: { recipient: 'dimas@uji.test', subject: { contains: 'REG-' } } })).toBe(1);
    expect(res.body.data).toMatchObject({ source: 'sekolah', contactEmail: 'dimas@uji.test', school: { id: ctx.school.id } });
    // Catatan netral hanya di audit log.
    const log = await prisma.auditLog.findFirst({ where: { entity: 'placement_requests', action: 'tambah_kuota' } });
    expect(log).toMatchObject({ entityId: ctx.quota.id, oldValue: { jumlah: 1 }, newValue: { jumlah: 2 }, userId: ctx.hrd.user.id });
    expect(log.reason).toMatch(/^Kuota ditambah satu untuk pelamar yang didaftarkan HRD \(REG-/);
    // Pelamar yang didaftarkan HRD tampil sama seperti pelamar lain di daftar.
    const list = (await api().get('/api/v1/application-students?sort=nama').set(auth(ctx.hrd.token))).body.data;
    const dimas = list.find((a) => a.nama === 'Dimas Pratama');
    expect(dimas).toMatchObject({ status: 'pengajuan_masuk', application: { source: 'sekolah' } });

    expect((await accept(ctx, ctx.students[1].id)).body.error.code).toBe('QUOTA_FULL');
    const accepted = await accept(ctx, dimas.id);
    expect(accepted.status).toBe(200);
    expect(await prisma.participant.count({ where: { requestId: ctx.quota.id } })).toBe(2);
    // Pendaftaran ulang pelamar yang sama ditolak.
    expect((await register(ctx)).body.error.details[0].field).toBe('nisnNim');
  });

  it('program Dibuka yang batas daftarnya lewat: kursi tambahan tidak dipakai pelamar lain, lalu program Terpenuhi', async () => {
    const ctx = await setup({ jumlah: 1, batas: addDays(T, -1) });
    const res = await register(ctx);
    expect(res.status).toBe(201);
    expect(await jumlah(ctx)).toBe(2);
    expect((await accept(ctx, ctx.students[0].id)).status).toBe(200);
    expect((await accept(ctx, ctx.students[1].id)).body.error.code).toBe('QUOTA_FULL');
    const dimas = await prisma.applicationStudent.findFirst({ where: { nama: 'Dimas Pratama' } });
    expect((await accept(ctx, dimas.id)).status).toBe(200);
    expect((await prisma.placementRequest.findUnique({ where: { id: ctx.quota.id } })).status).toBe('terpenuhi');
  });

  it('pelamar dengan kursi tambahan ditolak: kuota dikembalikan dan tercatat', async () => {
    const ctx = await setup();
    await accept(ctx, ctx.students[0].id);
    const res = await register(ctx);
    const dimas = res.body.data.students[0];
    const rejected = await api().post(`/api/v1/application-students/${dimas.id}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'Tidak hadir interview.' });
    expect(rejected.status).toBe(200);
    expect(await jumlah(ctx)).toBe(1);
    const log = await prisma.auditLog.findFirst({ where: { entity: 'placement_requests', action: 'kurangi_kuota' } });
    expect(log).toMatchObject({ oldValue: { jumlah: 2 }, newValue: { jumlah: 1 } });
  });
});
