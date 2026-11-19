import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createSchool, inboxOf, loginAs, resetDb } from './helpers.js';

const T = today();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
beforeEach(resetDb);

async function setup() {
  const school = await createSchool({ name: 'SMK Pengunggah' });
  const other = await createSchool({ name: 'SMK Lain' });
  const pemohon = await loginAs('pemohon', { schoolId: school.id, name: 'Bu Guru', email: 'guru@smkuji.test' });
  const rekan = await loginAs('pemohon', { schoolId: school.id, email: 'rekan@smkuji.test' });
  const asing = await loginAs('pemohon', { schoolId: other.id, email: 'asing@smklain.test' });
  const hrd = await loginAs('hrd');
  return { school, pemohon, rekan, asing, hrd };
}
const upload = async (token) => (await api().post('/api/v1/files').set(auth(token)).field('category', 'mou').attach('file', png, 'mou.png')).body.data.id;
const body = (fileId, extra = {}) => ({ fileId, nomor: 'MOU/SMK/2026/07', tanggalMulai: addDays(T, -10), tanggalBerakhir: addDays(T, 355), ...extra });
// Email dikenali dari subjeknya (template tidak disimpan di outbox).
const outbox = (subject) => prisma.notificationOutbox.findMany({ where: { subject: { contains: subject } }, orderBy: { id: 'asc' } });

describe('MOU diunggah instansi lalu diperiksa HRD', () => {
  it('unggahan instansi menunggu validasi, HRD diberi tahu di aplikasi tanpa email, dan tidak bisa diunggah dobel', async () => {
    const ctx = await setup();
    const res = await api().post('/api/v1/my/mou').set(auth(ctx.pemohon.token)).send(body(await upload(ctx.pemohon.token)));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'draft', fromInstitution: true, schoolId: ctx.school.id, nomor: 'MOU/SMK/2026/07' });
    // HRD diberi tahu lewat notifikasi aplikasi (2026-11-19), tanpa email.
    expect(await outbox('menunggu validasi')).toEqual([]);
    const [uploaded] = await inboxOf(ctx.hrd.user.id, 'mou-diunggah');
    expect(uploaded).toMatchObject({ judul: 'SMK Pengunggah mengunggah MOU', tautan: `/sekolah/${ctx.school.id}` });
    expect(uploaded.isi).toContain('Bu Guru mengunggah MOU nomor MOU/SMK/2026/07');

    const again = await api().post('/api/v1/my/mou').set(auth(ctx.rekan.token)).send(body(await upload(ctx.rekan.token)));
    expect(again.status).toBe(409);

    const mine = await api().get('/api/v1/my/mou').set(auth(ctx.rekan.token));
    expect(mine.body.data).toMatchObject({ menunggu: true, mouAktif: false, items: [{ status: 'draft', pengunggah: 'Bu Guru' }] });
    const pending = await api().get('/api/v1/mou/pending').set(auth(ctx.hrd.token));
    expect(pending.body.data.map((m) => m.school.name)).toEqual(['SMK Pengunggah']);
    const schools = await api().get('/api/v1/schools?search=Pengunggah').set(auth(ctx.hrd.token));
    expect(schools.body.data[0].mou.state).toBe('menunggu_validasi');
  });

  it('isian wajib, dan file harus unggahan akun itu sendiri', async () => {
    const ctx = await setup();
    const missing = await api().post('/api/v1/my/mou').set(auth(ctx.pemohon.token)).send({ fileId: await upload(ctx.pemohon.token) });
    expect(missing.status).toBe(400);
    expect(missing.body.error.details.map((d) => d.field).sort()).toEqual(['nomor', 'tanggalBerakhir', 'tanggalMulai']);
    const reversed = await api().post('/api/v1/my/mou').set(auth(ctx.pemohon.token))
      .send(body(await upload(ctx.pemohon.token), { tanggalMulai: addDays(T, 10), tanggalBerakhir: T }));
    expect(reversed.status).toBe(400);
    const foreign = await api().post('/api/v1/my/mou').set(auth(ctx.pemohon.token)).send(body(await upload(ctx.asing.token)));
    expect(foreign.status).toBe(400);
    expect(foreign.body.error.details[0].field).toBe('fileId');
    expect(await prisma.mou.count()).toBe(0);
  });

  it('ditolak dengan alasan yang tampil di akun instansi, lalu unggah ulang dan divalidasi', async () => {
    const ctx = await setup();
    const first = (await api().post('/api/v1/my/mou').set(auth(ctx.pemohon.token)).send(body(await upload(ctx.pemohon.token)))).body.data;

    expect((await api().post(`/api/v1/mou/${first.id}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'x' })).status).toBe(400);
    const rejected = await api().post(`/api/v1/mou/${first.id}/reject`).set(auth(ctx.hrd.token)).send({ alasan: 'Tanda tangan direktur belum ada.' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data).toMatchObject({ status: 'ditolak', reviewNote: 'Tanda tangan direktur belum ada.' });
    expect(await outbox('perlu diunggah ulang')).toEqual([]);
    expect((await inboxOf(ctx.pemohon.user.id, 'mou-ditolak'))[0].isi).toContain('Tanda tangan direktur belum ada.');
    expect((await api().get('/api/v1/my/mou').set(auth(ctx.pemohon.token))).body.data.items[0]).toMatchObject({ status: 'ditolak', reviewNote: 'Tanda tangan direktur belum ada.' });
    expect((await api().post(`/api/v1/mou/${first.id}/validate`).set(auth(ctx.hrd.token))).status).toBe(409);
    const log = await prisma.auditLog.findFirst({ where: { entity: 'mou', action: 'reject' } });
    expect(log.reason).toBe('Tanda tangan direktur belum ada.');

    const second = (await api().post('/api/v1/my/mou').set(auth(ctx.rekan.token)).send(body(await upload(ctx.rekan.token)))).body.data;
    const valid = await api().post(`/api/v1/mou/${second.id}/validate`).set(auth(ctx.hrd.token));
    expect(valid.body.data.status).toBe('aktif');
    expect(await outbox('sudah divalidasi')).toEqual([]);
    // Hasil pemeriksaan hanya ke akun pengunggahnya.
    expect(await inboxOf(ctx.rekan.user.id, 'mou-divalidasi')).toHaveLength(1);
    expect(await inboxOf(ctx.pemohon.user.id, 'mou-divalidasi')).toEqual([]);
    expect((await api().get('/api/v1/my/mou').set(auth(ctx.pemohon.token))).body.data).toMatchObject({ mouAktif: true, menunggu: false });

    // File MOU bisa diunduh semua akun instansinya, tidak oleh instansi lain.
    expect((await api().get(`/api/v1/files/${second.fileId}`).set(auth(ctx.pemohon.token))).status).toBe(200);
    expect((await api().get(`/api/v1/files/${second.fileId}`).set(auth(ctx.asing.token))).status).toBe(403);
  });
});
