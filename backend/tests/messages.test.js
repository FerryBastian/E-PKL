import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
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
const outbox = (template) => prisma.notificationOutbox.findMany({ where: { payload: { path: ['template'], equals: template } }, orderBy: { id: 'asc' } });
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

  it('status dan email mengikuti giliran: beberapa pesan beruntun hanya satu email', async () => {
    const ctx = await setup();
    const { body } = await send(ctx.guru, 'Halo HRD.');
    const id = body.data.id;
    await send(ctx.guru, 'MOU kami berakhir bulan depan.');
    const toHrd = await outbox('pesan-instansi');
    expect(toHrd.map((m) => m.recipient)).toEqual([ctx.hrd.user.email]);
    expect(toHrd[0]).toMatchObject({ subject: 'Pesan baru dari SMK Pesan di E-PKL' });
    expect(toHrd[0].body).toContain('Halo HRD.');

    const waiting = await api().get('/api/v1/institution-messages?status=menunggu_hrd').set(auth(ctx.hrd.token));
    expect(waiting.body.data.map((t) => t.id)).toEqual([id]);
    expect(waiting.body.data[0]).toMatchObject({ school: { name: 'SMK Pesan' }, pesanTerakhir: { isi: 'MOU kami berakhir bulan depan.' } });

    const replied = await api().post(`/api/v1/institution-messages/${id}/replies`).set(auth(ctx.hrd.token)).send({ isi: 'Silakan unggah draf MOU baru.' });
    expect(replied.status).toBe(201);
    expect(replied.body.data.status).toBe('ditangani');
    await api().post(`/api/v1/institution-messages/${id}/replies`).set(auth(ctx.hrd.token)).send({ isi: 'Lewat menu Identitas instansi.' });
    expect((await outbox('balasan-hrd')).map((m) => m.recipient).sort()).toEqual([ctx.guru.user.email, ctx.rekan.user.email].sort());
    expect((await api().post(`/api/v1/institution-messages/${id}/handled`).set(auth(ctx.hrd.token))).status).toBe(409);

    await send(ctx.rekan, 'Terima kasih.');
    expect(await outbox('pesan-instansi')).toHaveLength(2);
    const handled = await api().post(`/api/v1/institution-messages/${id}/handled`).set(auth(ctx.hrd.token));
    expect(handled.body.data).toMatchObject({ status: 'ditangani', handler: { id: ctx.hrd.user.id } });
    expect(handled.body.data.messages).toHaveLength(5);
    expect(await prisma.auditLog.count({ where: { entity: 'message_threads' } })).toBe(2);
    expect((await api().get('/api/v1/institution-messages/999').set(auth(ctx.hrd.token))).status).toBe(404);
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
