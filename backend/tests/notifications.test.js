import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { channels } from '../src/modules/notifications/notifications.channels.js';
import { enqueue, processOutbox } from '../src/modules/notifications/notifications.service.js';
import { render } from '../src/modules/notifications/notifications.templates.js';
import { api, loginAs, resetDb } from './helpers.js';

beforeEach(resetDb);
afterEach(() => vi.restoreAllMocks());

const makeDue = () => prisma.notificationOutbox.updateMany({ data: { nextAttemptAt: new Date(Date.now() - 1000) } });

describe('template email', () => {
  it('mengisi variabel dan meloloskan karakter HTML', () => {
    const { subject, text, html } = render('uji-coba', { senderName: '<Budi & Ani>' });
    expect(subject).toBe('Email uji coba DIIP');
    expect(text).toContain('<Budi & Ani>');
    expect(html).toContain('&lt;Budi &amp; Ani&gt;');
    expect(html).not.toContain('<Budi');
  });

  it('gagal jika variabel tidak diisi', () => {
    expect(() => render('uji-coba', {})).toThrow(/senderName/);
  });
});

describe('worker outbox', () => {
  it('mengirim baris pending dan menandainya sent', async () => {
    const sendSpy = vi.spyOn(channels, 'email');
    await enqueue(prisma, { recipient: 'a@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    expect(await processOutbox()).toEqual({ sent: 1, retried: 0, failed: 0 });
    expect(sendSpy).toHaveBeenCalledOnce();
    const row = await prisma.notificationOutbox.findFirst();
    expect(row).toMatchObject({ status: 'sent', attempts: 1, lastError: null });
    expect(row.sentAt).toBeInstanceOf(Date);
    expect(await processOutbox()).toEqual({ sent: 0, retried: 0, failed: 0 });
  });

  it('mencoba ulang dengan jeda lalu menandai failed setelah 3 kali', async () => {
    vi.spyOn(channels, 'email').mockRejectedValue(new Error('SMTP menolak koneksi'));
    await enqueue(prisma, { recipient: 'a@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });

    expect(await processOutbox()).toEqual({ sent: 0, retried: 1, failed: 0 });
    let row = await prisma.notificationOutbox.findFirst();
    expect(row).toMatchObject({ status: 'pending', attempts: 1, lastError: 'SMTP menolak koneksi' });
    expect(row.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
    // Belum waktunya dicoba lagi.
    expect(await processOutbox()).toEqual({ sent: 0, retried: 0, failed: 0 });

    await makeDue();
    await processOutbox();
    await makeDue();
    expect(await processOutbox()).toEqual({ sent: 0, retried: 0, failed: 1 });
    row = await prisma.notificationOutbox.findFirst();
    expect(row).toMatchObject({ status: 'failed', attempts: 3 });
  });

  it('menghapus isi email sensitif setelah terkirim', async () => {
    await enqueue(prisma, { recipient: 'a@uji.test', template: 'uji-coba', data: { senderName: 'Admin' }, sensitive: true });
    await processOutbox();
    const row = await prisma.notificationOutbox.findFirst();
    expect(row.body).not.toContain('Admin');
    expect(row.payload).toEqual({ sensitive: true });
  });

  it('dua worker bersamaan tidak mengirim baris yang sama dua kali', async () => {
    const sendSpy = vi.spyOn(channels, 'email');
    for (let i = 0; i < 5; i += 1) await enqueue(prisma, { recipient: `${i}@uji.test`, template: 'uji-coba', data: { senderName: 'Admin' } });
    const [a, b] = await Promise.all([processOutbox(), processOutbox()]);
    expect(a.sent + b.sent).toBe(5);
    expect(sendSpy).toHaveBeenCalledTimes(5);
  });
});

describe('endpoint notifikasi', () => {
  it('admin mengirim email uji coba yang terkirim lewat outbox', async () => {
    const { token } = await loginAs('admin');
    const res = await api().post('/api/v1/notifications/test-email').set('Authorization', `Bearer ${token}`).send({ recipient: 'Tujuan@Uji.test' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ recipient: 'tujuan@uji.test', status: 'pending', subject: 'Email uji coba DIIP' });
    await processOutbox();
    expect((await prisma.notificationOutbox.findUnique({ where: { id: res.body.data.id } })).status).toBe('sent');
  });

  it('HRD tidak bisa mengirim email uji coba, divisi tidak bisa melihat outbox', async () => {
    const hrd = await loginAs('hrd');
    expect((await api().post('/api/v1/notifications/test-email').set('Authorization', `Bearer ${hrd.token}`).send({ recipient: 'a@uji.test' })).status).toBe(403);
    const divisi = await loginAs('divisi');
    expect((await api().get('/api/v1/notifications/outbox').set('Authorization', `Bearer ${divisi.token}`)).status).toBe(403);
  });

  it('daftar outbox memakai meta halaman, bisa difilter, dan tidak memuat isi email', async () => {
    const { token } = await loginAs('hrd');
    await enqueue(prisma, { recipient: 'a@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    await enqueue(prisma, { recipient: 'b@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    await prisma.notificationOutbox.updateMany({ where: { recipient: 'b@uji.test' }, data: { status: 'failed', attempts: 3 } });

    const all = await api().get('/api/v1/notifications/outbox').set('Authorization', `Bearer ${token}`);
    expect(all.status).toBe(200);
    expect(all.body.meta).toEqual({ page: 1, limit: 20, total: 2, pengirimanDimatikan: false });
    expect(all.body.data[0].body).toBeUndefined();
    expect(all.body.data[0].payload).toBeUndefined();

    const failed = await api().get('/api/v1/notifications/outbox?status=failed').set('Authorization', `Bearer ${token}`);
    expect(failed.body.data.map((row) => row.recipient)).toEqual(['b@uji.test']);
    expect((await api().get('/api/v1/notifications/outbox?sort=body').set('Authorization', `Bearer ${token}`)).status).toBe(400);
  });

  it('kirim ulang hanya untuk notifikasi gagal', async () => {
    const { token } = await loginAs('hrd');
    const row = await enqueue(prisma, { recipient: 'a@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    const pending = await api().post(`/api/v1/notifications/${row.id}/retry`).set('Authorization', `Bearer ${token}`);
    expect(pending.status).toBe(409);
    await prisma.notificationOutbox.update({ where: { id: row.id }, data: { status: 'failed', attempts: 3 } });
    const retried = await api().post(`/api/v1/notifications/${row.id}/retry`).set('Authorization', `Bearer ${token}`);
    expect(retried.status).toBe(200);
    expect(retried.body.data).toMatchObject({ status: 'pending', attempts: 0 });
    expect(await processOutbox()).toEqual({ sent: 1, retried: 0, failed: 0 });
  });
});

// Saklar MESSAGING_PAUSED (permintaan pengguna 2026-11-18): selama sistem dikembangkan dengan data sungguhan, email dan
// WhatsApp tidak boleh terkirim. Pesan tetap tercatat berstatus Ditahan dan tidak dikirim otomatis setelah saklar dimatikan.
describe('pengiriman dimatikan sementara', () => {
  afterEach(() => { env.messagingPaused = false; });

  it('pesan baru dan pesan yang sudah menunggu ditahan, tidak dikirim, dan tetap tidak dikirim setelah dinyalakan lagi', async () => {
    const sendSpy = vi.spyOn(channels, 'email');
    const lama = await enqueue(prisma, { recipient: 'lama@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    env.messagingPaused = true;
    const baru = await enqueue(prisma, { recipient: 'baru@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    expect(baru).toMatchObject({ status: 'ditahan', lastError: 'Pengiriman email dan WhatsApp sedang dimatikan sementara.' });
    expect(await processOutbox()).toEqual({ sent: 0, retried: 0, failed: 0, held: 1 });
    expect(await prisma.notificationOutbox.findUnique({ where: { id: lama.id } })).toMatchObject({ status: 'ditahan', attempts: 0 });

    env.messagingPaused = false;
    await makeDue();
    expect(await processOutbox()).toEqual({ sent: 0, retried: 0, failed: 0 });
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('kirim uji dan kirim ulang ditolak selama mati; setelah dinyalakan, pesan ditahan bisa dikirim ulang satu per satu', async () => {
    const { token } = await loginAs('admin');
    const auth = { Authorization: `Bearer ${token}` };
    env.messagingPaused = true;
    const test = await api().post('/api/v1/notifications/test-email').set(auth).send({ recipient: 'uji@uji.test' });
    expect(test.status).toBe(409);
    expect(test.body.error.code).toBe('MESSAGING_PAUSED');
    const row = await enqueue(prisma, { recipient: 'a@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    expect((await api().post(`/api/v1/notifications/${row.id}/retry`).set(auth)).status).toBe(409);
    const list = await api().get('/api/v1/notifications/outbox?status=ditahan').set(auth);
    expect(list.body.meta.pengirimanDimatikan).toBe(true);
    expect(list.body.data.map((r) => r.recipient)).toEqual(['a@uji.test']);
    expect((await api().get('/api/v1/auth/me').set(auth)).body.data.pengirimanDimatikan).toBe(true);
    // Profil dari login juga membawanya, karena aplikasi memakai profil itu sampai halaman dimuat ulang.
    const relogin = await api().post('/api/v1/auth/login').send({ email: (await prisma.user.findFirst({ where: { role: 'admin' } })).email, password: 'kata-sandi-uji-123' });
    expect(relogin.body.data.user.pengirimanDimatikan).toBe(true);

    env.messagingPaused = false;
    const retried = await api().post(`/api/v1/notifications/${row.id}/retry`).set(auth);
    expect(retried.body.data).toMatchObject({ status: 'pending', attempts: 0 });
    vi.spyOn(channels, 'email');
    expect(await processOutbox()).toEqual({ sent: 1, retried: 0, failed: 0 });
  });
});
