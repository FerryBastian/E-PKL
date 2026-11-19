import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { channels } from '../src/modules/notifications/notifications.channels.js';
import { enqueue, processOutbox } from '../src/modules/notifications/notifications.service.js';
import { findWhatsappNumber } from '../src/modules/notifications/notifications.repository.js';
import { toWhatsappText } from '../src/modules/notifications/notifications.templates.js';
import { toWhatsappNumber } from '../src/utils/phone.js';
import { api, auth, createFile, createSchool, createUser, loginAs, resetDb } from './helpers.js';

const original = { ...env.whatsapp };
const enable = () => Object.assign(env.whatsapp, { baseUrl: 'http://gowa.test', username: 'epkl', password: 'rahasia', deviceId: 'epkl', delayMs: 0 });
const okResponse = () => new Response(JSON.stringify({ code: 'SUCCESS', message: 'Success', results: { message_id: 'ABC' } }), { status: 200 });
const rowsOf = (channel) => prisma.notificationOutbox.findMany({ where: { channel }, orderBy: { id: 'asc' } });

beforeEach(resetDb);
afterEach(() => {
  Object.assign(env.whatsapp, original);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('nomor WhatsApp', () => {
  it.each([
    ['081234567890', '6281234567890'],
    ['0812-3456-7890', '6281234567890'],
    ['+62 812 3456 7890', '6281234567890'],
    ['6281234567890', '6281234567890'],
    ['81234567890', '6281234567890'],
  ])('%s menjadi format internasional', (raw, expected) => {
    expect(toWhatsappNumber(raw)).toBe(expected);
  });

  it.each([['021-8890-1122'], ['0812'], ['bukan nomor'], [''], [null], [undefined], ['+1 415 555 0100']])('%s ditolak', (raw) => {
    expect(toWhatsappNumber(raw)).toBeNull();
  });
});

describe('mencari nomor penerima dari email', () => {
  const none = { findFirst: async () => null };
  const db = (overrides = {}) => ({ user: none, participant: none, applicationStudent: none, application: none, school: none, ...overrides });

  it('nomor di akun diutamakan', async () => {
    const number = await findWhatsappNumber(db({
      user: { findFirst: async () => ({ phone: '0811-1111-1111', school: null }) },
      participant: { findFirst: async () => ({ phone: '0822-2222-2222' }) },
    }), 'a@uji.test');
    expect(number).toBe('6281111111111');
  });

  it('peserta memakai nomor terbarunya, lalu nomor saat didaftarkan', async () => {
    expect(await findWhatsappNumber(db({ participant: { findFirst: async () => ({ phone: '0822-2222-2222' }) } }), 'a@uji.test')).toBe('6282222222222');
    expect(await findWhatsappNumber(db({ applicationStudent: { findFirst: async () => ({ phone: '0833-3333-3333' }) } }), 'a@uji.test')).toBe('6283333333333');
  });

  it('nomor kantor dilewati dan pencarian lanjut ke sumber berikutnya', async () => {
    const number = await findWhatsappNumber(db({
      user: { findFirst: async () => ({ phone: null, school: { contactPhone: '021-8890-1122' } }) },
      application: { findFirst: async () => ({ contactPhone: '0844-4444-4444' }) },
    }), 'a@uji.test');
    expect(number).toBe('6284444444444');
  });

  it('nomor dari pengajuan terbaru mengalahkan kontak instansi, karena pengajunya bisa sudah berganti', async () => {
    const number = await findWhatsappNumber(db({
      user: { findFirst: async () => ({ phone: null, school: { contactPhone: '0855-5555-5555' } }) },
      application: { findFirst: async () => ({ contactPhone: '0866-6666-6666' }) },
    }), 'a@uji.test');
    expect(number).toBe('6286666666666');
  });

  it('akun instansi tanpa pengajuan memakai nomor kontak instansinya', async () => {
    const school = await createSchool({ contactPhone: '0855-5555-5555' });
    await createUser('pemohon', { email: 'hubin@uji.test', schoolId: school.id });
    expect(await findWhatsappNumber(prisma, 'HUBIN@uji.test')).toBe('6285555555555');
  });

  it('tanpa nomor hasilnya kosong', async () => {
    expect(await findWhatsappNumber(prisma, 'tidak-ada@uji.test')).toBeNull();
  });
});

describe('WhatsApp mendampingi email', () => {
  const send = (extra = {}) => enqueue(prisma, { recipient: 'pic@uji.test', template: 'pengingat-penilaian', data: { name: 'Budi', jumlah: 1, divisi: 'Produksi', daftar: '- Ani', url: 'http://x' }, ...extra });

  beforeEach(async () => {
    await createUser('hrd', { email: 'pic@uji.test', phone: '0812-3456-7890' });
  });

  it('mati selama GOWA belum diatur, dan email tetap berjalan', async () => {
    await send();
    expect(await rowsOf('email')).toHaveLength(1);
    expect(await rowsOf('whatsapp')).toHaveLength(0);
  });

  it('membuat baris WhatsApp berisi judul tebal dan isi email', async () => {
    enable();
    await send();
    const [row] = await rowsOf('whatsapp');
    const [email] = await rowsOf('email');
    expect(row.recipient).toBe('6281234567890');
    expect(row.subject).toBe(email.subject);
    expect(row.body).toBe(`*${email.subject}*\n\n${email.body}`);
    expect(await rowsOf('email')).toHaveLength(1);
  });

  it('penerima tanpa nomor tetap mendapat email', async () => {
    enable();
    await enqueue(prisma, { recipient: 'tanpa@uji.test', template: 'uji-coba', channel: 'email', data: { senderName: 'A' }, relatedType: 'notifikasi' });
    await send({ recipient: 'tanpa-nomor@uji.test' });
    expect(await rowsOf('whatsapp')).toHaveLength(0);
    expect(await rowsOf('email')).toHaveLength(2);
  });

  it('email uji coba tidak ikut dikirim ke WhatsApp', async () => {
    enable();
    await enqueue(prisma, { recipient: 'pic@uji.test', template: 'uji-coba', data: { senderName: 'Admin' } });
    expect(await rowsOf('whatsapp')).toHaveLength(0);
  });

  // Pesan yang perlu disimpan tetapi tidak mendesak cukup lewat email (permintaan pengguna 2026-11-19).
  it.each([
    ['tautan-status', { name: 'Ani', noRegistrasiPeserta: 'REG-1-01', penempatan: 'Produksi', sekolah: 'SMK A', url: 'http://x' }],
    ['sertifikat-siap', { name: 'Ani', nomor: '13.0001', url: 'http://x' }],
    ['surat-umum', { name: 'SMK A', perihal: 'Perpanjangan masa PKL', jenis: 'surat perpanjangan', nomor: '1/X', untuk: '', tentang: '' }],
  ])('%s hanya lewat email', async (template, data) => {
    enable();
    await enqueue(prisma, { recipient: 'pic@uji.test', template, data });
    expect(await rowsOf('email')).toHaveLength(1);
    expect(await rowsOf('whatsapp')).toHaveLength(0);
  });

  it('notifikasi channel dbis tidak ikut dikirim ke WhatsApp', async () => {
    enable();
    await send({ channel: 'dbis' });
    expect(await rowsOf('whatsapp')).toHaveLength(0);
  });

  it('lampiran menjadi baris sendiri supaya coba ulang tidak mengulang teks', async () => {
    enable();
    const file = await createFile();
    await send({ attachments: [file.id] });
    const rows = await rowsOf('whatsapp');
    expect(rows).toHaveLength(2);
    expect(rows[0].payload.attachments).toEqual([]);
    expect(rows[1].payload.attachments).toEqual([file.id]);
  });

  it('isi bertautan token dihapus dari outbox setelah terkirim', async () => {
    enable();
    vi.spyOn(channels, 'email').mockResolvedValue();
    vi.stubGlobal('fetch', vi.fn(async () => okResponse()));
    await send({ sensitive: true });
    await processOutbox();
    const [row] = await rowsOf('whatsapp');
    expect(row.status).toBe('sent');
    expect(row.body).toBe('[isi disamarkan setelah terkirim]');
  });
});

describe('bahasa pesan WhatsApp', () => {
  it('judul ditebalkan dan isinya dipisah baris kosong', () => {
    expect(toWhatsappText('Judul', 'Isi')).toBe('*Judul*\n\nIsi');
  });

  it.each([
    ['Bersama email ini kami kirimkan surat.', 'Bersama pesan ini kami kirimkan surat.'],
    ['Surat terlampir di email ini.', 'Surat terlampir di pesan ini.'],
    ['Simpan email ini; tautannya tetap.', 'Simpan pesan ini; tautannya tetap.'],
    ['Bila tidak meminta, abaikan email ini.', 'Bila tidak meminta, abaikan pesan ini.'],
    ['Akun untuk Anda dengan email ini.', 'Akun untuk Anda dengan email Anda.'],
    ['Hasil juga dikirim ke email ini.', 'Hasil juga dikirim ke email Anda.'],
  ])('%s', (text, expected) => {
    expect(toWhatsappText('J', text)).toBe(`*J*\n\n${expected}`);
  });

  it('tidak mengajak membalas, karena nomor sistem tidak dipantau', () => {
    expect(toWhatsappText('J', 'Jika ada pertanyaan, balas email ini atau hubungi HRD.')).toBe('*J*\n\nJika ada pertanyaan, hubungi HRD.');
  });

  it('semua template yang dikirim ke WhatsApp sudah punya padanan', () => {
    const dir = new URL('../src/modules/notifications/templates/', import.meta.url);
    const templates = readdirSync(dir).filter((name) => name.endsWith('.txt') && name !== 'uji-coba.txt');
    expect(templates.length).toBeGreaterThan(20);
    for (const name of templates) expect(toWhatsappText('J', readFileSync(new URL(name, dir), 'utf8')), name).not.toMatch(/email ini/i);
  });
});

describe('urutan kirim', () => {
  it('baris dikirim sesuai urutan dibuat, supaya teks tiba sebelum lampirannya', async () => {
    enable();
    const sent = [];
    vi.spyOn(channels, 'whatsapp').mockImplementation(async (row) => { sent.push(row.id); });
    for (let i = 0; i < 12; i += 1) {
      await prisma.notificationOutbox.create({ data: { channel: 'whatsapp', recipient: '6281234567890', subject: 'S', body: 'B' } });
    }
    // Baris tengah disentuh supaya urutan fisiknya di tabel tidak lagi sama dengan urutan id.
    const rows = await rowsOf('whatsapp');
    for (const row of rows.slice(0, 6)) await prisma.notificationOutbox.update({ where: { id: row.id }, data: { subject: 'S2' } });
    await processOutbox();
    expect(sent).toEqual(rows.map((row) => row.id));
  });
});

describe('pengiriman ke GOWA', () => {
  const row = { recipient: '6281234567890', subject: 'Judul', body: 'Isi pesan', payload: {} };

  beforeEach(enable);

  it('mengirim teks dengan Basic Auth dan device yang benar', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal('fetch', fetchMock);
    await channels.whatsapp(row);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://gowa.test/send/message');
    expect(options.headers.Authorization).toBe(`Basic ${Buffer.from('epkl:rahasia').toString('base64')}`);
    expect(options.headers['X-Device-Id']).toBe('epkl');
    expect(JSON.parse(options.body)).toEqual({ phone: '6281234567890@s.whatsapp.net', message: 'Isi pesan' });
  });

  it('pesan gagal dari GOWA menjadi alasan yang terbaca di Pesan keluar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 'INTERNAL_SERVER_ERROR', message: 'you are not loggin' }), { status: 500 })));
    await expect(channels.whatsapp(row)).rejects.toThrow('GOWA 500: you are not loggin');
  });

  it('jawaban 200 tanpa SUCCESS tetap dianggap gagal', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 'NOT_REGISTERED', message: 'nomor tidak terdaftar' }), { status: 200 })));
    await expect(channels.whatsapp(row)).rejects.toThrow('nomor tidak terdaftar');
  });

  it('GOWA mati masuk coba ulang, tidak memutus antrean', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } }); }));
    await prisma.notificationOutbox.create({ data: { channel: 'whatsapp', recipient: '6281234567890', subject: 'S', body: 'B', payload: {} } });
    expect(await processOutbox()).toEqual({ sent: 0, retried: 1, failed: 0 });
    const [saved] = await rowsOf('whatsapp');
    expect(saved).toMatchObject({ status: 'pending', attempts: 1 });
    expect(saved.lastError).toContain('GOWA tidak bisa dihubungi (ECONNREFUSED)');
  });
});

describe('uji coba dan pemantauan', () => {
  it('uji coba ditolak dengan jelas selama GOWA belum diatur', async () => {
    const { token } = await loginAs('admin');
    const res = await api().post('/api/v1/notifications/test-whatsapp').set(auth(token)).send({ recipient: '081234567890' });
    expect(res.status).toBe(409);
    expect(res.body.message).toContain('belum');
  });

  it('uji coba masuk antrean dengan nomor yang sudah dinormalkan', async () => {
    enable();
    const { token } = await loginAs('admin');
    const res = await api().post('/api/v1/notifications/test-whatsapp').set(auth(token)).send({ recipient: '0812-3456-7890' });
    expect(res.status).toBe(201);
    expect((await rowsOf('whatsapp'))[0].recipient).toBe('6281234567890');
  });

  it('nomor yang tidak valid ditolak', async () => {
    enable();
    const { token } = await loginAs('admin');
    const res = await api().post('/api/v1/notifications/test-whatsapp').set(auth(token)).send({ recipient: '021-8890-1122' });
    expect(res.status).toBe(400);
  });

  it('HRD tidak boleh mengirim uji coba', async () => {
    const { token } = await loginAs('hrd');
    expect((await api().post('/api/v1/notifications/test-whatsapp').set(auth(token)).send({ recipient: '081234567890' })).status).toBe(403);
  });

  it('daftar outbox bisa disaring per channel WhatsApp', async () => {
    await prisma.notificationOutbox.create({ data: { channel: 'whatsapp', recipient: '6281234567890', subject: 'S', body: 'B' } });
    const { token } = await loginAs('hrd');
    const res = await api().get('/api/v1/notifications/outbox?channel=whatsapp').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });
});

describe('nomor HP di akun', () => {
  it('admin bisa mengisi, mengganti, dan mengosongkan nomor', async () => {
    const { token } = await loginAs('admin');
    const created = await api().post('/api/v1/users').set(auth(token)).send({ name: 'PIC', email: 'pic2@uji.test', role: 'hrd', phone: '0812-3456-7890' });
    expect(created.status).toBe(201);
    expect(created.body.data.phone).toBe('0812-3456-7890');
    const cleared = await api().patch(`/api/v1/users/${created.body.data.id}`).set(auth(token)).send({ phone: '' });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.phone).toBeNull();
  });

  it('nomor yang bukan HP ditolak dengan pesan yang jelas', async () => {
    const { token } = await loginAs('admin');
    const res = await api().post('/api/v1/users').set(auth(token)).send({ name: 'PIC', email: 'pic3@uji.test', role: 'hrd', phone: '021-8890-1122' });
    expect(res.status).toBe(400);
  });
});
