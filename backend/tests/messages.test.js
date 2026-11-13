import { access } from 'node:fs/promises';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { resolveStoredPath } from '../src/modules/files/files.service.js';
import { api, auth, createSchool, loginAs, resetDb } from './helpers.js';

beforeEach(resetDb);

async function setup() {
  const school = await createSchool({ name: 'SMK Pesan' });
  const otherSchool = await createSchool({ name: 'SMK Lain' });
  return {
    school,
    hrd: await loginAs('hrd'),
    divisi: await loginAs('divisi'),
    guru: await loginAs('pemohon', { schoolId: school.id }),
    rekan: await loginAs('pemohon', { schoolId: school.id }),
    lain: await loginAs('pemohon', { schoolId: otherSchool.id }),
  };
}
const send = (who, isi) => api().post('/api/v1/my/messages').set(auth(who.token)).send({ isi });

describe('chat instansi dengan HRD', () => {
  it('satu percakapan per instansi: kosong sebelum pesan pertama, lalu dibagi semua akun instansi itu', async () => {
    const ctx = await setup();
    const empty = await api().get('/api/v1/my/messages').set(auth(ctx.guru.token));
    expect(empty.body.data).toMatchObject({ id: null, messages: [], school: { name: 'SMK Pesan' } });

    const first = await send(ctx.guru, 'Selamat pagi, Bu. Mau tanya jadwal pembekalan.');
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({ status: 'menunggu_hrd', school: { name: 'SMK Pesan' } });
    const second = await send(ctx.rekan, 'Untuk siswa angkatan November.');
    expect(second.body.data.id).toBe(first.body.data.id);
    expect(second.body.data.messages.map((m) => m.isi)).toEqual(['Selamat pagi, Bu. Mau tanya jadwal pembekalan.', 'Untuk siswa angkatan November.']);
    expect(await prisma.messageThread.count()).toBe(1);

    expect((await api().get('/api/v1/my/messages').set(auth(ctx.lain.token))).body.data.messages).toEqual([]);
    expect((await api().get('/api/v1/institution-messages').set(auth(ctx.guru.token))).status).toBe(403);
    expect((await api().get('/api/v1/institution-messages').set(auth(ctx.divisi.token))).status).toBe(403);
    expect((await api().get('/api/v1/my/messages').set(auth(ctx.hrd.token))).status).toBe(403);
    expect((await send(ctx.guru, '   ')).status).toBe(400);
  });

  it('akun instansi tanpa identitas instansi tidak bisa memakai chat', async () => {
    const noSchool = await loginAs('pemohon');
    expect((await send(noSchool, 'Halo')).status).toBe(409);
    expect((await api().get('/api/v1/my/messages').set(auth(noSchool.token))).status).toBe(409);
  });

  it('status mengikuti giliran, dan chat tidak mengirim email ke pihak mana pun', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Halo HRD.');
    const id = body.data.id;
    await send(ctx.guru, 'MOU kami berakhir bulan depan.');

    const waiting = await api().get('/api/v1/institution-messages?status=menunggu_hrd').set(auth(ctx.hrd.token));
    expect(waiting.body.data.map((t) => t.id)).toEqual([id]);
    expect(waiting.body.data[0]).toMatchObject({ school: { name: 'SMK Pesan' }, pesanTerakhir: { isi: 'MOU kami berakhir bulan depan.' } });

    const replied = await api().post(`/api/v1/institution-messages/${id}/replies`).set(auth(ctx.hrd.token)).send({ isi: 'Silakan unggah draf MOU baru.' });
    expect(replied.status).toBe(201);
    expect(replied.body.data.status).toBe('ditangani');

    // Chat yang dibuka HRD langsung ditangani (2026-11-13); admin yang membuka tidak dihitung.
    await send(ctx.rekan, 'Terima kasih.');
    const admin = await loginAs('admin');
    expect((await api().get(`/api/v1/institution-messages/${id}`).set(auth(admin.token))).body.data.status).toBe('menunggu_hrd');
    const opened = await api().get(`/api/v1/institution-messages/${id}`).set(auth(ctx.hrd.token));
    expect(opened.body.data).toMatchObject({ status: 'ditangani', handler: { id: ctx.hrd.user.id } });
    expect(opened.body.data.messages).toHaveLength(4);
    expect(await prisma.auditLog.findMany({ where: { entity: 'message_threads' }, orderBy: { id: 'asc' }, select: { action: true } })).toEqual([{ action: 'create' }, { action: 'dibuka_hrd' }]);
    await api().get(`/api/v1/institution-messages/${id}`).set(auth(ctx.hrd.token));
    expect(await prisma.auditLog.count({ where: { entity: 'message_threads' } })).toBe(2);
    expect((await api().post(`/api/v1/institution-messages/${id}/handled`).set(auth(ctx.hrd.token))).status).toBe(404);
    expect((await api().get('/api/v1/institution-messages/999').set(auth(ctx.hrd.token))).status).toBe(404);

    expect(await prisma.notificationOutbox.count()).toBe(0);
  });

  it('status terbaca per pihak: satu akun cukup, admin tidak dihitung, dan pesan baru belum terbaca sampai dibuka', async () => {
    const ctx = await setup();
    const admin = await loginAs('admin');
    const asHrd = (id) => api().get(`/api/v1/institution-messages/${id}`).set(auth(ctx.hrd.token));
    const asInstansi = (who) => api().get('/api/v1/my/messages').set(auth(who.token));

    const { body } = await send(ctx.guru, 'Halo HRD.');
    const id = body.data.id;
    const first = body.data.messages[0].createdAt;
    expect(body.data.hrdReadAt).toBeNull();

    await api().get(`/api/v1/institution-messages/${id}`).set(auth(admin.token));
    expect((await asInstansi(ctx.guru)).body.data.hrdReadAt).toBeNull();

    await asHrd(id);
    expect((await asInstansi(ctx.guru)).body.data.hrdReadAt).toBe(first);

    const replied = await api().post(`/api/v1/institution-messages/${id}/replies`).set(auth(ctx.hrd.token)).send({ isi: 'Silakan.' });
    const replyAt = replied.body.data.messages[1].createdAt;
    expect(replied.body.data.instansiReadAt).toBe(first);
    await asInstansi(ctx.rekan);
    expect((await asHrd(id)).body.data.instansiReadAt).toBe(replyAt);

    await send(ctx.guru, 'Terima kasih.');
    expect((await asInstansi(ctx.guru)).body.data.hrdReadAt).toBe(replyAt);
  });

  it('polling tanpa pesan baru tidak menulis ke database', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Halo HRD.');
    const open = () => api().get(`/api/v1/institution-messages/${body.data.id}`).set(auth(ctx.hrd.token));
    await open();
    const { updatedAt } = await prisma.messageThread.findUnique({ where: { id: body.data.id } });
    await open();
    expect((await prisma.messageThread.findUnique({ where: { id: body.data.id } })).updatedAt).toEqual(updatedAt);
  });
});

describe('emoji di chat', () => {
  it('tersimpan utuh, termasuk emoji empat byte dan yang berpenanda varian', async () => {
    const ctx = await setup();
    const isi = 'Terima kasih 🙏👍 ❤️ ✅';
    const { status, body } = await send(ctx.guru, isi);
    expect(status).toBe(201);
    expect(body.data.messages[0].isi).toBe(isi);
    expect((await prisma.message.findFirst()).isi).toBe(isi);
    const list = await api().get('/api/v1/institution-messages').set(auth(ctx.hrd.token));
    expect(list.body.data[0].pesanTerakhir.isi).toBe(isi);
    const unread = await api().get('/api/v1/institution-messages/unread').set(auth(ctx.hrd.token));
    expect(unread.body.data.latest.isi).toBe(isi);
  });

  it('pesan berisi emoji saja diterima', async () => {
    const ctx = await setup();
    expect((await send(ctx.guru, '👍')).status).toBe(201);
  });
});

describe('lampiran chat', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
  const attach = (who, buffer, name, isi) => {
    const req = api().post('/api/v1/my/messages').set(auth(who.token)).attach('file', buffer, name);
    return isi === undefined ? req : req.field('isi', isi);
  };
  const download = async (who, id) => (await api().get(`/api/v1/files/${id}`).set(auth(who.token))).status;

  it('gambar berketerangan tersimpan di pesan, dan bisa dibuka semua akun instansi itu serta HRD, bukan pihak lain', async () => {
    const ctx = await setup();
    const res = await attach(ctx.guru, png, 'denah.png', 'Ini denah sekolah.');
    expect(res.status).toBe(201);
    const [message] = res.body.data.messages;
    expect(message).toMatchObject({ isi: 'Ini denah sekolah.', file: { originalName: 'denah.png', mime: 'image/png' } });

    expect(await download(ctx.guru, message.file.id)).toBe(200);
    expect(await download(ctx.rekan, message.file.id)).toBe(200);
    expect(await download(ctx.hrd, message.file.id)).toBe(200);
    expect(await download(ctx.lain, message.file.id)).toBe(403);
    expect(await download(ctx.divisi, message.file.id)).toBe(403);
  });

  it('file dari HRD bisa dibuka instansi tujuannya saja', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Mohon templatenya.');
    const res = await api().post(`/api/v1/institution-messages/${body.data.id}/replies`).set(auth(ctx.hrd.token)).attach('file', pdf, 'template.pdf');
    expect(res.status).toBe(201);
    const { file } = res.body.data.messages[1];
    expect(file).toMatchObject({ originalName: 'template.pdf', mime: 'application/pdf' });
    expect(await download(ctx.rekan, file.id)).toBe(200);
    expect(await download(ctx.lain, file.id)).toBe(403);
  });

  it('pesan boleh hanya berisi file, tetapi tidak boleh kosong sama sekali', async () => {
    const ctx = await setup();
    const res = await attach(ctx.guru, png, 'foto.png');
    expect(res.status).toBe(201);
    expect(res.body.data.messages[0]).toMatchObject({ isi: '', file: { originalName: 'foto.png' } });

    const empty = await api().post('/api/v1/my/messages').set(auth(ctx.guru.token)).field('isi', '   ');
    expect(empty.status).toBe(400);
    expect(empty.body.error.details[0].field).toBe('isi');
  });

  it('id file dari browser diabaikan, jadi file orang lain tidak bisa ditempelkan untuk mendapat akses', async () => {
    const ctx = await setup();
    const { body } = await attach(ctx.lain, png, 'rahasia.png');
    const secret = body.data.messages[0].file.id;
    const res = await api().post('/api/v1/my/messages').set(auth(ctx.guru.token)).send({ isi: 'Halo', fileId: secret, file: { id: secret } });
    expect(res.status).toBe(201);
    expect(res.body.data.messages[0].file).toBeNull();
    expect(await download(ctx.guru, secret)).toBe(403);
  });

  it('Excel diterima di chat, tanpa melonggarkan aturan unggah di tempat lain', async () => {
    const ctx = await setup();
    const book = new ExcelJS.Workbook();
    book.addWorksheet('Siswa').addRow(['Nama']);
    const xlsx = Buffer.from(await book.xlsx.writeBuffer());
    expect((await attach(ctx.guru, xlsx, 'siswa.xlsx')).status).toBe(201);
    const general = await api().post('/api/v1/files').set(auth(ctx.guru.token)).field('category', 'lainnya').attach('file', xlsx, 'siswa.xlsx');
    expect(general.status).toBe(415);
  });

  it('jenis file berbahaya ditolak dari isinya, dan tidak meninggalkan pesan atau chat', async () => {
    const ctx = await setup();
    const res = await attach(ctx.guru, Buffer.from('<svg onload="alert(1)"></svg>'), 'foto.png', 'Lihat ini');
    expect(res.status).toBe(415);
    expect(await prisma.message.count()).toBe(0);
    expect(await prisma.messageThread.count()).toBe(0);
  });

  it('file di atas batas ukuran ditolak', async () => {
    const ctx = await setup();
    const big = Buffer.concat([png, Buffer.alloc(6 * 1024 * 1024)]);
    expect((await attach(ctx.guru, big, 'besar.png')).status).toBe(413);
  });

  it('daftar percakapan dan chat belum dibaca menyebut file pada pesan terakhir', async () => {
    const ctx = await setup();
    await attach(ctx.guru, png, 'denah.png');
    const list = await api().get('/api/v1/institution-messages').set(auth(ctx.hrd.token));
    expect(list.body.data[0].pesanTerakhir).toMatchObject({ isi: '', file: { originalName: 'denah.png', mime: 'image/png' } });
    const unread = await api().get('/api/v1/institution-messages/unread').set(auth(ctx.hrd.token));
    expect(unread.body.data.latest).toMatchObject({ isi: '', fileName: 'denah.png', fileMime: 'image/png' });
  });
});

describe('chat belum dibaca', () => {
  const unreadInstansi = async (who) => (await api().get('/api/v1/my/messages/unread').set(auth(who.token))).body.data;
  const unreadHrd = async (who) => (await api().get('/api/v1/institution-messages/unread').set(auth(who.token))).body.data;
  const reply = (who, id, isi) => api().post(`/api/v1/institution-messages/${id}/replies`).set(auth(who.token)).send({ isi });

  it('HRD: yang dihitung instansinya, bukan pesannya, sampai HRD membuka chat itu', async () => {
    const ctx = await setup();
    expect(await unreadHrd(ctx.hrd)).toEqual({ count: 0, latest: null });
    const { body } = await send(ctx.guru, 'Halo HRD.');
    await send(ctx.rekan, 'Mau tanya MOU.');

    const { messages } = (await api().get('/api/v1/my/messages').set(auth(ctx.guru.token))).body.data;
    expect(await unreadHrd(ctx.hrd)).toEqual({
      count: 1,
      latest: { id: messages[1].id, threadId: body.data.id, schoolName: 'SMK Pesan', authorName: ctx.rekan.user.name, isi: 'Mau tanya MOU.', fileName: null, fileMime: null },
    });

    const other = await send(ctx.lain, 'Salam dari SMK Lain.');
    expect((await unreadHrd(ctx.hrd)).count).toBe(2);
    await api().get(`/api/v1/institution-messages/${other.body.data.id}`).set(auth(ctx.hrd.token));
    expect((await unreadHrd(ctx.hrd)).count).toBe(1);

    await api().get(`/api/v1/institution-messages/${body.data.id}`).set(auth(ctx.hrd.token));
    expect(await unreadHrd(ctx.hrd)).toEqual({ count: 0, latest: null });
  });

  it('admin membuka chat tidak mengurangi jumlah milik HRD', async () => {
    const ctx = await setup();
    const admin = await loginAs('admin');
    const { body } = await send(ctx.guru, 'Halo HRD.');
    await api().get(`/api/v1/institution-messages/${body.data.id}`).set(auth(admin.token));
    expect((await unreadHrd(ctx.hrd)).count).toBe(1);
  });

  it('admin punya hitungan sendiri: membukanya hanya mengosongkan milik admin, HRD dan centang instansi tidak berubah', async () => {
    const ctx = await setup();
    const admin = await loginAs('admin');
    const { body } = await send(ctx.guru, 'Halo HRD.');
    expect(await unreadHrd(admin)).toMatchObject({ count: 1, latest: { isi: 'Halo HRD.' } });

    await api().get(`/api/v1/institution-messages/${body.data.id}`).set(auth(admin.token));
    expect((await unreadHrd(admin)).count).toBe(0);
    expect((await unreadHrd(ctx.hrd)).count).toBe(1);
    expect((await api().get('/api/v1/my/messages').set(auth(ctx.guru.token))).body.data.hrdReadAt).toBeNull();

    await send(ctx.rekan, 'Satu lagi.');
    expect((await unreadHrd(admin)).count).toBe(1);
  });

  it('HRD membuka chat tidak mengosongkan hitungan admin', async () => {
    const ctx = await setup();
    const admin = await loginAs('admin');
    const { body } = await send(ctx.guru, 'Halo HRD.');
    await api().get(`/api/v1/institution-messages/${body.data.id}`).set(auth(ctx.hrd.token));
    expect((await unreadHrd(admin)).count).toBe(1);
  });

  it('instansi: hanya balasan HRD yang terhitung, bukan pesan rekan satu instansi', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Halo HRD.');
    await send(ctx.rekan, 'Saya juga ikut.');
    expect((await unreadInstansi(ctx.guru)).count).toBe(0);

    await reply(ctx.hrd, body.data.id, 'Silakan.');
    await reply(ctx.hrd, body.data.id, 'Lewat menu Identitas instansi.');
    expect(await unreadInstansi(ctx.rekan)).toMatchObject({
      count: 1,
      latest: { threadId: body.data.id, schoolName: 'SMK Pesan', authorName: ctx.hrd.user.name, isi: 'Lewat menu Identitas instansi.' },
    });
    expect((await unreadInstansi(ctx.lain)).count).toBe(0);

    await api().get('/api/v1/my/messages').set(auth(ctx.guru.token));
    expect((await unreadInstansi(ctx.rekan)).count).toBe(0);
  });

  it('akun instansi tanpa identitas instansi mendapat nol, bukan galat, karena dipanggil dari kerangka aplikasi', async () => {
    const noSchool = await loginAs('pemohon');
    expect(await unreadInstansi(noSchool)).toEqual({ count: 0, latest: null });
  });

  it('hak akses mengikuti peran', async () => {
    const ctx = await setup();
    expect((await api().get('/api/v1/institution-messages/unread').set(auth(ctx.guru.token))).status).toBe(403);
    expect((await api().get('/api/v1/my/messages/unread').set(auth(ctx.hrd.token))).status).toBe(403);
    expect((await api().get('/api/v1/my/messages/unread')).status).toBe(401);
  });
});

describe('hapus pesan chat', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const removeMine = (who, id) => api().delete(`/api/v1/my/messages/${id}`).set(auth(who.token));
  const removeStaff = (who, id) => api().delete(`/api/v1/institution-messages/messages/${id}`).set(auth(who.token));
  const replyTo = (who, threadId, isi) => api().post(`/api/v1/institution-messages/${threadId}/replies`).set(auth(who.token)).send({ isi });
  const thread = (id) => prisma.messageThread.findUnique({ where: { id } });

  it('pengirim menghapus pesannya: baris tetap ada sebagai tanda, tetapi isinya hilang', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Salah ketik nomor rekening 12345.');
    const [message] = body.data.messages;

    const res = await removeMine(ctx.guru, message.id);
    expect(res.status).toBe(200);
    expect(res.body.data.messages).toHaveLength(1);
    expect(res.body.data.messages[0]).toMatchObject({ id: message.id, isi: '', file: null });
    expect(res.body.data.messages[0].deletedAt).toBeTruthy();
    const row = await prisma.message.findUnique({ where: { id: message.id } });
    expect(row.isi).toBe('');
  });

  it('file lampiran hilang dari database dan disk, dan tidak bisa diunduh lagi oleh siapa pun', async () => {
    const ctx = await setup();
    const { body } = await api().post('/api/v1/my/messages').set(auth(ctx.guru.token)).attach('file', png, 'kk-salah.png');
    const [message] = body.data.messages;
    const stored = await prisma.file.findUnique({ where: { id: message.file.id } });
    const absolute = resolveStoredPath(stored.storedPath);
    await expect(access(absolute)).resolves.toBeUndefined();

    expect((await removeMine(ctx.guru, message.id)).status).toBe(200);

    expect(await prisma.file.findUnique({ where: { id: message.file.id } })).toBeNull();
    await expect(access(absolute)).rejects.toThrow();
    expect((await api().get(`/api/v1/files/${message.file.id}`).set(auth(ctx.hrd.token))).status).toBe(404);
    expect((await api().get(`/api/v1/files/${message.file.id}`).set(auth(ctx.guru.token))).status).toBe(404);
  });

  it('audit log mencatat penghapusan dan nama file, tanpa isi pesan', async () => {
    const ctx = await setup();
    const { body } = await api().post('/api/v1/my/messages').set(auth(ctx.guru.token)).field('isi', 'Rahasia sekali').attach('file', png, 'kk-salah.png');
    const [message] = body.data.messages;
    await removeMine(ctx.guru, message.id);

    const log = await prisma.auditLog.findFirst({ where: { entity: 'messages', entityId: message.id, action: 'hapus' } });
    expect(log.userId).toBe(ctx.guru.user.id);
    expect(JSON.stringify(log.oldValue)).toContain('kk-salah.png');
    expect(JSON.stringify(log)).not.toContain('Rahasia sekali');
  });

  it('hanya pengirimnya yang bisa menghapus, termasuk bukan rekan satu pihak', async () => {
    const ctx = await setup();
    const hrd2 = await loginAs('hrd');
    const { body } = await send(ctx.guru, 'Pesan guru.');
    const [fromSchool] = body.data.messages;
    const replied = await replyTo(ctx.hrd, body.data.id, 'Balasan HRD.');
    const fromHrd = replied.body.data.messages[1];

    expect((await removeMine(ctx.rekan, fromSchool.id)).status).toBe(403);
    expect((await removeStaff(ctx.hrd, fromSchool.id)).status).toBe(403);
    expect((await removeStaff(hrd2, fromHrd.id)).status).toBe(403);
    expect((await removeMine(ctx.lain, fromSchool.id)).status).toBe(404);
    expect((await removeStaff(ctx.divisi, fromHrd.id)).status).toBe(403);
    expect((await prisma.message.findUnique({ where: { id: fromSchool.id } })).deletedAt).toBeNull();
    expect((await removeStaff(ctx.hrd, fromHrd.id)).status).toBe(200);
  });

  it('menghapus dua kali tidak gagal dan tidak mengubah waktu hapus', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Dobel.');
    const [message] = body.data.messages;
    const first = await removeMine(ctx.guru, message.id);
    const second = await removeMine(ctx.guru, message.id);
    expect(second.status).toBe(200);
    expect(second.body.data.messages[0].deletedAt).toBe(first.body.data.messages[0].deletedAt);
    expect(await prisma.auditLog.count({ where: { entity: 'messages', entityId: message.id } })).toBe(1);
  });

  it('pesan yang dihapus tidak lagi dihitung belum dibaca', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Terkirim tidak sengaja.');
    expect((await api().get('/api/v1/institution-messages/unread').set(auth(ctx.hrd.token))).body.data.count).toBe(1);
    await removeMine(ctx.guru, body.data.messages[0].id);
    const res = await api().get('/api/v1/institution-messages/unread').set(auth(ctx.hrd.token));
    expect(res.body.data).toEqual({ count: 0, latest: null });
  });

  it('pesan instansi yang ditarik tidak lagi menunggu HRD, kecuali masih ada pesan lain yang belum dibalas', async () => {
    const ctx = await setup();
    const first = await send(ctx.guru, 'Pertanyaan.');
    const second = await send(ctx.guru, 'Tambahan.');
    const id = first.body.data.id;

    await removeMine(ctx.guru, second.body.data.messages[1].id);
    expect((await thread(id)).status).toBe('menunggu_hrd');
    await removeMine(ctx.guru, first.body.data.messages[0].id);
    expect((await thread(id)).status).toBe('ditangani');
  });

  it('balasan HRD yang dihapus membuat pertanyaan instansi kembali menunggu, kecuali chatnya sudah dibuka HRD sesudahnya', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Pertanyaan.');
    const id = body.data.id;
    const replied = await replyTo(ctx.hrd, id, 'Balasan salah.');

    await removeStaff(ctx.hrd, replied.body.data.messages[1].id);
    expect((await thread(id)).status).toBe('menunggu_hrd');

    const openChat = () => api().get(`/api/v1/institution-messages/${id}`).set(auth(ctx.hrd.token));
    await openChat();
    const again = await replyTo(ctx.hrd, id, 'Balasan kedua.');
    await api().post(`/api/v1/my/messages`).set(auth(ctx.guru.token)).send({ isi: 'Terima kasih.' });
    await openChat();
    await removeStaff(ctx.hrd, again.body.data.messages[2].id);
    expect((await thread(id)).status).toBe('ditangani');
  });

  it('cuplikan daftar chat memakai penanda hapus, tanpa isi lama', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Isi lama.');
    await removeMine(ctx.guru, body.data.messages[0].id);
    const res = await api().get('/api/v1/institution-messages').set(auth(ctx.hrd.token));
    expect(res.body.data[0].pesanTerakhir.isi).toBe('');
    expect(res.body.data[0].pesanTerakhir.deletedAt).toBeTruthy();
  });
});

describe('stream SSE chat', () => {
  let server;
  let base;
  const open = [];
  beforeAll(async () => {
    server = app.listen(0);
    await new Promise((resolve) => { server.once('listening', resolve); });
    base = `http://127.0.0.1:${server.address().port}/api/v1`;
  });
  afterAll(() => {
    open.splice(0).forEach((abort) => abort());
    server.closeAllConnections();
    server.close();
  });

  async function stream(who, path) {
    const controller = new AbortController();
    open.push(() => controller.abort());
    const res = await fetch(`${base}${path}`, { headers: auth(who.token), signal: controller.signal });
    const seen = [];
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    (async () => {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        seen.push(...[...value.matchAll(/^data: (.+)$/gm)].map((m) => JSON.parse(m[1])));
      }
    })().catch(() => {});
    return { res, seen };
  }

  describe('sinyal mengetik', () => {
    const typing = (who, active = true) => api().post('/api/v1/my/messages/typing').set(auth(who.token)).send({ active });
    const staffTyping = (who, id, active = true) => api().post(`/api/v1/institution-messages/${id}/typing`).set(auth(who.token)).send({ active });
    const settle = () => new Promise((resolve) => { setTimeout(resolve, 60); });
    const typingEvents = (s) => s.seen.filter((event) => event.typing);

    it('instansi mengetik: sampai ke HRD dengan nama, tidak ke rekan sendiri atau instansi lain', async () => {
      const ctx = await setup();
      const { body } = await send(ctx.guru, 'Halo.');
      const hrd = await stream(ctx.hrd, '/institution-messages/stream');
      const rekan = await stream(ctx.rekan, '/my/messages/stream');
      const lain = await stream(ctx.lain, '/my/messages/stream');

      expect((await typing(ctx.guru)).status).toBe(204);
      await settle();

      expect(typingEvents(hrd)).toEqual([{ threadId: body.data.id, typing: { id: ctx.guru.user.id, name: ctx.guru.user.name, active: true } }]);
      expect(typingEvents(rekan)).toEqual([]);
      expect(lain.seen).toEqual([]);
    });

    it('HRD mengetik: sampai ke semua akun instansi itu, tidak ke HRD lain atau instansi lain', async () => {
      const ctx = await setup();
      const { body } = await send(ctx.guru, 'Halo.');
      const rekan = await stream(ctx.rekan, '/my/messages/stream');
      const lain = await stream(ctx.lain, '/my/messages/stream');
      const hrdLain = await stream(await loginAs('hrd'), '/institution-messages/stream');

      expect((await staffTyping(ctx.hrd, body.data.id)).status).toBe(204);
      await settle();

      expect(typingEvents(rekan)).toEqual([{ threadId: body.data.id, typing: { id: ctx.hrd.user.id, name: ctx.hrd.user.name, active: true } }]);
      expect(typingEvents(hrdLain)).toEqual([]);
      expect(lain.seen).toEqual([]);
    });

    it('berhenti mengetik ikut diumumkan', async () => {
      const ctx = await setup();
      await send(ctx.guru, 'Halo.');
      const hrd = await stream(ctx.hrd, '/institution-messages/stream');
      await typing(ctx.guru, false);
      await settle();
      expect(typingEvents(hrd)[0].typing.active).toBe(false);
    });

    it('tidak mengubah data chat apa pun', async () => {
      const ctx = await setup();
      const { body } = await send(ctx.guru, 'Halo.');
      const before = await prisma.messageThread.findUnique({ where: { id: body.data.id } });
      await typing(ctx.guru);
      await staffTyping(ctx.hrd, body.data.id);
      expect(await prisma.messageThread.findUnique({ where: { id: body.data.id } })).toEqual(before);
      expect(await prisma.message.count()).toBe(1);
      expect(await prisma.auditLog.count({ where: { entity: 'messages' } })).toBe(0);
    });

    it('instansi yang belum punya chat tidak gagal dan tidak mengumumkan apa pun', async () => {
      const ctx = await setup();
      const hrd = await stream(ctx.hrd, '/institution-messages/stream');
      expect((await typing(ctx.guru)).status).toBe(204);
      await settle();
      expect(hrd.seen).toEqual([]);
    });

    it('menolak chat yang tidak ada, peran lain, dan isian yang salah', async () => {
      const ctx = await setup();
      const { body } = await send(ctx.guru, 'Halo.');
      expect((await staffTyping(ctx.hrd, 999999)).status).toBe(404);
      expect((await staffTyping(ctx.divisi, body.data.id)).status).toBe(403);
      expect((await staffTyping(ctx.guru, body.data.id)).status).toBe(403);
      expect((await api().post('/api/v1/my/messages/typing').set(auth(ctx.guru.token)).send({ active: 'ya' })).status).toBe(400);
      expect((await api().post('/api/v1/my/messages/typing').send({ active: true })).status).toBe(401);
    });
  });

  it('pesan diumumkan ke instansi itu dan HRD, tidak ke instansi lain, dan isi pesan tidak ikut terkirim', async () => {
    const ctx = await setup();
    const hrd = await stream(ctx.hrd, '/institution-messages/stream');
    const rekan = await stream(ctx.rekan, '/my/messages/stream');
    const lain = await stream(ctx.lain, '/my/messages/stream');
    expect(hrd.res.status).toBe(200);
    expect(hrd.res.headers.get('content-type')).toContain('text/event-stream');

    const { body } = await send(ctx.guru, 'Rahasia instansi.');
    const event = { threadId: body.data.id };
    await vi.waitFor(() => expect(rekan.seen).toEqual([event]));
    await vi.waitFor(() => expect(hrd.seen).toEqual([event]));
    expect(lain.seen).toEqual([]);
  });

  it('balasan dan chat yang dibuka HRD diumumkan ke instansi', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Halo HRD.');
    const id = body.data.id;
    const guru = await stream(ctx.guru, '/my/messages/stream');

    await api().post(`/api/v1/institution-messages/${id}/replies`).set(auth(ctx.hrd.token)).send({ isi: 'Halo.' });
    await vi.waitFor(() => expect(guru.seen).toHaveLength(1));
    await send(ctx.rekan, 'Terima kasih.');
    await vi.waitFor(() => expect(guru.seen).toHaveLength(2));
    await api().get(`/api/v1/institution-messages/${id}`).set(auth(ctx.hrd.token));
    await vi.waitFor(() => expect(guru.seen).toHaveLength(3));
  });

  it('tanda baca diumumkan sekali: membuka ulang tanpa pesan baru tidak memicu event', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Halo HRD.');
    const guru = await stream(ctx.guru, '/my/messages/stream');
    const openChat = () => api().get(`/api/v1/institution-messages/${body.data.id}`).set(auth(ctx.hrd.token));

    await openChat();
    await vi.waitFor(() => expect(guru.seen).toEqual([{ threadId: body.data.id }]));
    await openChat();
    await send(ctx.rekan, 'Satu lagi.');
    await vi.waitFor(() => expect(guru.seen).toHaveLength(2));
  });

  it('hak akses stream mengikuti peran', async () => {
    const ctx = await setup();
    const noSchool = await loginAs('pemohon');
    const status = async (who, path) => (await api().get(`/api/v1${path}`).set(auth(who.token))).status;
    expect(await status(noSchool, '/my/messages/stream')).toBe(409);
    expect(await status(ctx.divisi, '/institution-messages/stream')).toBe(403);
    expect(await status(ctx.guru, '/institution-messages/stream')).toBe(403);
    expect(await status(ctx.hrd, '/my/messages/stream')).toBe(403);
    expect((await api().get('/api/v1/my/messages/stream')).status).toBe(401);
  });
});
