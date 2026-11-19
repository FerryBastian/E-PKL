import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { sendMouExpiryReminders } from '../src/modules/schools/mou-reminders.js';
import { expireOverdue, hasActiveMou } from '../src/modules/schools/mou.service.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createMou, createSchool, createUser, loginAs, resetDb } from './helpers.js';

const T = today();
beforeEach(resetDb);

describe('hasActiveMou', () => {
  it('aktif hanya jika status aktif dan hari ini di dalam masa berlaku', async () => {
    const running = await createSchool();
    await createMou(running.id, { tanggalMulai: addDays(T, -30), tanggalBerakhir: addDays(T, 30) });
    const notStarted = await createSchool();
    await createMou(notStarted.id, { tanggalMulai: addDays(T, 1), tanggalBerakhir: addDays(T, 365) });
    const expiredByDate = await createSchool();
    await createMou(expiredByDate.id, { tanggalMulai: addDays(T, -400), tanggalBerakhir: addDays(T, -1) });
    const draftOnly = await createSchool();
    await createMou(draftOnly.id, { status: 'draft', tanggalMulai: addDays(T, -1), tanggalBerakhir: addDays(T, 30) });
    const archived = await createSchool();
    await createMou(archived.id, { status: 'arsip', tanggalMulai: addDays(T, -1), tanggalBerakhir: addDays(T, 30) });
    const none = await createSchool();

    expect(await hasActiveMou(running.id)).toBe(true);
    expect(await hasActiveMou(notStarted.id)).toBe(false);
    expect(await hasActiveMou(expiredByDate.id)).toBe(false);
    expect(await hasActiveMou(draftOnly.id)).toBe(false);
    expect(await hasActiveMou(archived.id)).toBe(false);
    expect(await hasActiveMou(none.id)).toBe(false);
  });

  it('hari pertama dan hari terakhir masa berlaku termasuk aktif', async () => {
    const school = await createSchool();
    await createMou(school.id, { tanggalMulai: T, tanggalBerakhir: addDays(T, 10) });
    expect(await hasActiveMou(school.id, T)).toBe(true);
    expect(await hasActiveMou(school.id, addDays(T, 10))).toBe(true);
    expect(await hasActiveMou(school.id, addDays(T, 11))).toBe(false);
    expect(await hasActiveMou(school.id, addDays(T, -1))).toBe(false);
  });
});

describe('alur MOU berjalan', () => {
  it('unggah, lengkapi data, validasi, lalu terkunci dari perubahan', async () => {
    const { token, user } = await loginAs('hrd');
    const school = await createSchool();
    const file = await createFile('mou', user.id);

    const created = await api().post(`/api/v1/schools/${school.id}/mou`).set(auth(token)).send({ fileId: file.id });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ status: 'draft', nomor: null, tanggalMulai: null });

    const incomplete = await api().post(`/api/v1/mou/${created.body.data.id}/validate`).set(auth(token));
    expect(incomplete.status).toBe(400);
    expect(incomplete.body.error.code).toBe('MOU_INCOMPLETE');
    expect(incomplete.body.error.details.map((d) => d.field)).toEqual(['nomor', 'tanggalMulai', 'tanggalBerakhir']);

    const badDates = await api().patch(`/api/v1/mou/${created.body.data.id}`).set(auth(token))
      .send({ nomor: '01/MOU/2026', tanggalMulai: addDays(T, 10), tanggalBerakhir: T });
    expect(badDates.status).toBe(400);
    expect(badDates.body.error.details[0].field).toBe('tanggalBerakhir');

    const filled = await api().patch(`/api/v1/mou/${created.body.data.id}`).set(auth(token))
      .send({ nomor: '01/MOU/2026', tanggalMulai: addDays(T, -10), tanggalBerakhir: addDays(T, 700) });
    expect(filled.status).toBe(200);
    expect(filled.body.data.tanggalMulai).toBe(addDays(T, -10));

    const validated = await api().post(`/api/v1/mou/${created.body.data.id}/validate`).set(auth(token));
    expect(validated.status).toBe(200);
    expect(validated.body.data).toMatchObject({ status: 'aktif', validatedBy: user.id });
    expect(await hasActiveMou(school.id)).toBe(true);

    const locked = await api().patch(`/api/v1/mou/${created.body.data.id}`).set(auth(token)).send({ nomor: 'ubah' });
    expect(locked.status).toBe(409);

    const actions = (await prisma.auditLog.findMany({ where: { entity: 'mou' }, orderBy: { id: 'asc' } })).map((l) => l.action);
    expect(actions).toEqual(['create', 'update', 'validate']);
  });

  it('MOU lama yang sudah lewat langsung tercatat kedaluwarsa saat divalidasi', async () => {
    const { token } = await loginAs('hrd');
    const school = await createSchool();
    const mou = await createMou(school.id, { status: 'draft', tanggalMulai: addDays(T, -800), tanggalBerakhir: addDays(T, -70) });
    const res = await api().post(`/api/v1/mou/${mou.id}/validate`).set(auth(token));
    expect(res.body.data.status).toBe('kedaluwarsa');
    expect(res.body.message).toMatch(/Kedaluwarsa/);
  });

  it('arsip mencatat alasan di audit log dan tidak bisa diulang', async () => {
    const { token } = await loginAs('hrd');
    const school = await createSchool();
    const mou = await createMou(school.id, { tanggalMulai: addDays(T, -1), tanggalBerakhir: addDays(T, 100) });
    const res = await api().post(`/api/v1/mou/${mou.id}/archive`).set(auth(token)).send({ alasan: 'Diganti MOU baru.' });
    expect(res.body.data.status).toBe('arsip');
    expect((await prisma.auditLog.findFirst({ where: { action: 'archive' } })).reason).toBe('Diganti MOU baru.');
    expect((await api().post(`/api/v1/mou/${mou.id}/archive`).set(auth(token)).send({})).status).toBe(409);
  });

  it('hanya admin dan HRD yang boleh mengelola MOU', async () => {
    const school = await createSchool();
    for (const role of ['divisi', 'pemohon']) {
      const { token } = await loginAs(role);
      expect((await api().post(`/api/v1/schools/${school.id}/mou`).set(auth(token)).send({})).status).toBe(403);
      expect((await api().get('/api/v1/mou/expiring').set(auth(token))).status).toBe(403);
    }
  });
});

describe('masa berlaku MOU', () => {
  it('job harian mengubah MOU aktif yang lewat menjadi kedaluwarsa', async () => {
    const school = await createSchool();
    const old = await createMou(school.id, { tanggalMulai: addDays(T, -400), tanggalBerakhir: addDays(T, -1) });
    const lastDay = await createMou(school.id, { tanggalMulai: addDays(T, -400), tanggalBerakhir: T });
    expect(await expireOverdue()).toEqual({ expired: 1 });
    expect((await prisma.mou.findUnique({ where: { id: old.id } })).status).toBe('kedaluwarsa');
    expect((await prisma.mou.findUnique({ where: { id: lastDay.id } })).status).toBe('aktif');
    expect(await prisma.auditLog.count({ where: { entity: 'mou', action: 'expire', entityId: old.id } })).toBe(1);
    expect(await expireOverdue()).toEqual({ expired: 0 });
  });

  it('GET /mou/expiring menampilkan MOU aktif yang berakhir dalam rentang hari', async () => {
    const { token } = await loginAs('hrd');
    const a = await createSchool({ name: 'Sekolah Dekat' });
    await createMou(a.id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, 20) });
    const b = await createSchool({ name: 'Sekolah Jauh' });
    await createMou(b.id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, 200) });
    const res = await api().get('/api/v1/mou/expiring?days=90').set(auth(token));
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ sisaHari: 20, school: { name: 'Sekolah Dekat' } });
  });

  it('pengingat dikirim sekali per ambang ke semua HRD aktif', async () => {
    await createUser('hrd', { email: 'hrd.a@uji.test' });
    await createUser('hrd', { email: 'hrd.b@uji.test' });
    await createUser('hrd', { email: 'hrd.nonaktif@uji.test', isActive: false });
    const school = await createSchool({ name: 'SMK Pengingat' });
    await createMou(school.id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, 85) });
    const far = await createSchool();
    await createMou(far.id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, 120) });

    expect(await sendMouExpiryReminders(T)).toEqual({ reminded: 1 });
    // Lewat notifikasi aplikasi sejak 2026-11-19, bukan email.
    expect(await prisma.notificationOutbox.count()).toBe(0);
    const sent = await prisma.inboxNotification.findMany({ include: { user: { select: { email: true } } } });
    expect(sent.map((r) => r.user.email).sort()).toEqual(['hrd.a@uji.test', 'hrd.b@uji.test']);
    expect(sent[0]).toMatchObject({ jenis: 'mou-akan-berakhir', judul: '1 MOU segera berakhir', tautan: '/sekolah?mou=akan_berakhir' });
    expect(sent[0].isi).toContain('SMK Pengingat');
    expect(sent[0].isi).toContain('85 hari lagi');

    // Hari berikutnya masih di ambang H-90 yang sama: tidak dikirim lagi.
    expect(await sendMouExpiryReminders(addDays(T, 1))).toEqual({ reminded: 0 });
    // Masuk ambang H-60: dikirim lagi sekali.
    expect(await sendMouExpiryReminders(addDays(T, 26))).toEqual({ reminded: 1 });
    expect(await sendMouExpiryReminders(addDays(T, 27))).toEqual({ reminded: 0 });
    expect(await prisma.inboxNotification.count()).toBe(4);
  });

  it('jika job sempat mati, hanya ambang terdekat yang dikirim', async () => {
    await createUser('hrd');
    const school = await createSchool();
    await createMou(school.id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, 25) });
    expect(await sendMouExpiryReminders(T)).toEqual({ reminded: 1 });
    const logs = await prisma.reminderLog.findMany();
    expect(logs).toHaveLength(1);
    expect(logs[0].scheduledFor.toISOString().slice(0, 10)).toBe(addDays(addDays(T, 25), -30));
  });
});
