import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createSchool, loginAs, resetDb } from './helpers.js';

beforeEach(resetDb);

const move = (token, id, body) => api().post(`/api/v1/mou-proposals/${id}/transition`).set(auth(token)).send(body);

describe('proposal MOU', () => {
  it('buat, ubah, dan pindah status tercatat juga di audit log (audit 2026-11-19)', async () => {
    const { token, user } = await loginAs('hrd');
    const school = await createSchool();
    const file = await createFile('proposal_mou', user.id);
    const { body } = await api().post('/api/v1/mou-proposals').set(auth(token)).send({ schoolId: school.id, judul: 'Uji', fileId: file.id });
    await api().patch(`/api/v1/mou-proposals/${body.data.id}`).set(auth(token)).send({ judul: 'Uji baru' });
    await move(token, body.data.id, { to: 'review_internal' });
    const logs = await prisma.auditLog.findMany({ where: { entity: 'mou_proposals', entityId: body.data.id }, orderBy: { id: 'asc' } });
    expect(logs.map((l) => l.action)).toEqual(['create', 'update', 'status']);
    expect(logs[1]).toMatchObject({ oldValue: { judul: 'Uji' }, newValue: { judul: 'Uji baru' } });
    expect(logs[2]).toMatchObject({ oldValue: { status: 'draft' }, newValue: { status: 'review_internal' } });
  });

  it('menjalani seluruh alur sampai MOU final masuk sebagai draft', async () => {
    const { token, user } = await loginAs('hrd');
    const school = await createSchool();
    const created = await api().post('/api/v1/mou-proposals').set(auth(token)).send({ schoolId: school.id, judul: 'MOU baru 2027' });
    expect(created.status).toBe(201);
    const { id } = created.body.data;

    const noFile = await move(token, id, { to: 'review_internal' });
    expect(noFile.status).toBe(400);
    expect(noFile.body.error.details[0].field).toBe('fileId');

    const proposalFile = await createFile('proposal_mou', user.id);
    await api().patch(`/api/v1/mou-proposals/${id}`).set(auth(token)).send({ fileId: proposalFile.id });
    expect((await move(token, id, { to: 'review_internal' })).body.data.status).toBe('review_internal');

    const backNoNote = await move(token, id, { to: 'draft' });
    expect(backNoNote.status).toBe(400);
    expect(backNoNote.body.error.details[0]).toEqual({ field: 'catatan', message: 'Tulis alasan proposal dikembalikan.' });

    expect((await move(token, id, { to: 'dikirim' })).body.data.status).toBe('dikirim');
    expect((await move(token, id, { to: 'direspons' })).status).toBe(400);
    expect((await move(token, id, { to: 'direspons', catatan: 'Sekolah minta durasi 3 tahun.' })).body.data.status).toBe('direspons');
    expect((await move(token, id, { to: 'pembahasan' })).body.data.status).toBe('pembahasan');
    expect((await api().patch(`/api/v1/mou-proposals/${id}`).set(auth(token)).send({ judul: 'MOU baru 2027 (revisi)' })).status).toBe(200);
    expect((await move(token, id, { to: 'final' })).body.data.status).toBe('final');

    expect((await move(token, id, { to: 'ditandatangani' })).status).toBe(400);
    const mouFile = await createFile('mou', user.id);
    const signed = await move(token, id, {
      to: 'ditandatangani',
      mou: { fileId: mouFile.id, nomor: '07/MOU/2027', tanggalMulai: today(), tanggalBerakhir: addDays(today(), 1095) },
    });
    expect(signed.status).toBe(200);
    expect(signed.body.data.status).toBe('ditandatangani');
    expect(signed.body.data.mou).toMatchObject({ nomor: '07/MOU/2027', status: 'draft' });
    const mou = await prisma.mou.findUnique({ where: { id: signed.body.data.mou.id } });
    expect(mou.schoolId).toBe(school.id);

    const events = signed.body.data.logs.map((l) => `${l.event}:${l.toStatus ?? ''}`);
    expect(events).toEqual([
      'dibuat:draft', 'diubah:', 'status:review_internal', 'status:dikirim', 'status:direspons',
      'status:pembahasan', 'diubah:', 'status:final', 'status:ditandatangani',
    ]);
    expect(signed.body.data.logs.find((l) => l.toStatus === 'direspons').catatan).toBe('Sekolah minta durasi 3 tahun.');
  });

  it('menolak transisi yang tidak sah dengan 409 dan label status', async () => {
    const { token } = await loginAs('hrd');
    const school = await createSchool();
    const { body } = await api().post('/api/v1/mou-proposals').set(auth(token)).send({ schoolId: school.id, judul: 'Uji' });
    const res = await move(token, body.data.id, { to: 'final' });
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Proposal berstatus Draft tidak bisa dipindah ke Final.');
  });

  it('perubahan isi hanya saat Draft atau Pembahasan, catatan bisa kapan saja', async () => {
    const { token, user } = await loginAs('hrd');
    const school = await createSchool();
    const file = await createFile('proposal_mou', user.id);
    const { body } = await api().post('/api/v1/mou-proposals').set(auth(token)).send({ schoolId: school.id, judul: 'Uji', fileId: file.id });
    await move(token, body.data.id, { to: 'review_internal' });
    expect((await api().patch(`/api/v1/mou-proposals/${body.data.id}`).set(auth(token)).send({ judul: 'X' })).status).toBe(409);
    const note = await api().post(`/api/v1/mou-proposals/${body.data.id}/notes`).set(auth(token)).send({ catatan: 'Menunggu tanda tangan direksi.' });
    expect(note.status).toBe(201);
    expect(note.body.data.logs.at(-1)).toMatchObject({ event: 'catatan', catatan: 'Menunggu tanda tangan direksi.' });
  });

  it('daftar bisa difilter status dan dicari nama sekolah', async () => {
    const { token } = await loginAs('hrd');
    const a = await createSchool({ name: 'SMK Merdeka' });
    const b = await createSchool({ name: 'SMA Harapan' });
    await api().post('/api/v1/mou-proposals').set(auth(token)).send({ schoolId: a.id, judul: 'Pertama' });
    await api().post('/api/v1/mou-proposals').set(auth(token)).send({ schoolId: b.id, judul: 'Kedua' });
    const res = await api().get('/api/v1/mou-proposals?search=merdeka&status=draft').set(auth(token));
    expect(res.body.meta.total).toBe(1);
    expect(res.body.data[0].school.name).toBe('SMK Merdeka');
  });
});

describe('riwayat perubahan proposal', () => {
  it('hanya mencatat isian yang berubah dengan nama yang dipahami pengguna', async () => {
    const { token, user } = await loginAs('hrd');
    const school = await createSchool();
    const { body } = await api().post('/api/v1/mou-proposals').set(auth(token)).send({ schoolId: school.id, judul: 'Tetap' });
    const file = await createFile('proposal_mou', user.id);
    const res = await api().patch(`/api/v1/mou-proposals/${body.data.id}`).set(auth(token)).send({ judul: 'Tetap', fileId: file.id });
    expect(res.body.data.logs.at(-1).catatan).toBe('Yang diubah: file proposal.');
    const same = await api().patch(`/api/v1/mou-proposals/${body.data.id}`).set(auth(token)).send({ judul: 'Tetap', fileId: file.id });
    expect(same.body.data.logs).toHaveLength(2);
  });
});
