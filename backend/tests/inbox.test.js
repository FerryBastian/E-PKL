import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { nameList, notify } from '../src/modules/notifications/inbox.service.js';
import { api, auth, loginAs, resetDb } from './helpers.js';

// Notifikasi di aplikasi (lonceng di bilah atas, permintaan pengguna 2026-11-19).
beforeEach(resetDb);

const add = (userId, n = 1, extra = {}) => Promise.all(Array.from({ length: n }, (_, i) => notify(prisma, {
  recipients: [userId], jenis: 'uji', judul: `Notifikasi ${i + 1}`, isi: 'Isi', tautan: '/beranda', ...extra,
})));

describe('notifikasi aplikasi', () => {
  it('pemilik melihat, menandai dibaca satu per satu atau semuanya; akun lain tidak bisa menyentuhnya', async () => {
    const divisi = await loginAs('divisi');
    const other = await loginAs('hrd');
    await add(divisi.user.id, 3);
    await add(other.user.id);
    const get = (path, who = divisi) => api().get(`/api/v1/my/notifications${path}`).set(auth(who.token));
    const post = (path, who = divisi) => api().post(`/api/v1/my/notifications${path}`).set(auth(who.token));

    const list = await get('');
    expect(list.status).toBe(200);
    expect(list.body.data).toMatchObject({ belumDibaca: 3, adaLagi: false });
    expect(list.body.data.items).toHaveLength(3);
    expect(list.body.data.items[0]).toMatchObject({ judul: expect.stringMatching(/^Notifikasi/), tautan: '/beranda', readAt: null, perusahaan: null });
    expect((await get('/unread')).body.data).toEqual({ belumDibaca: 3 });

    const [first] = list.body.data.items;
    const foreign = await prisma.inboxNotification.findFirst({ where: { userId: other.user.id } });
    expect((await post(`/${foreign.id}/read`)).status).toBe(404);
    expect((await post(`/${first.id}/read`)).body.data).toEqual({ belumDibaca: 2 });
    // Menandai ulang yang sudah dibaca tidak gagal dan tidak mengubah waktunya.
    const readAt = (await prisma.inboxNotification.findUnique({ where: { id: first.id } })).readAt;
    expect((await post(`/${first.id}/read`)).status).toBe(200);
    expect((await prisma.inboxNotification.findUnique({ where: { id: first.id } })).readAt).toEqual(readAt);

    expect((await post('/read-all')).body.data).toEqual({ belumDibaca: 0 });
    expect((await get('/unread', other)).body.data).toEqual({ belumDibaca: 1 });
    expect((await api().get('/api/v1/my/notifications')).status).toBe(401);
  });

  it('halaman berikutnya memakai id terakhir yang sudah tampil', async () => {
    const pemohon = await loginAs('pemohon');
    await add(pemohon.user.id, 32);
    const page1 = (await api().get('/api/v1/my/notifications').set(auth(pemohon.token))).body.data;
    expect(page1.items).toHaveLength(30);
    expect(page1.adaLagi).toBe(true);
    const page2 = (await api().get(`/api/v1/my/notifications?sebelum=${page1.items.at(-1).id}`).set(auth(pemohon.token))).body.data;
    expect(page2.items).toHaveLength(2);
    expect(page2.adaLagi).toBe(false);
    expect(new Set([...page1.items, ...page2.items].map((n) => n.id)).size).toBe(32);
  });

  it('pelaku dan penerima ganda dilewati; isi yang terlalu panjang dipotong', async () => {
    const a = await loginAs('hrd');
    const b = await loginAs('hrd');
    const count = await notify(prisma, {
      recipients: [a.user, b.user, b.user.id, null], exceptUserId: a.user.id, jenis: 'uji', judul: 'x', isi: 'y'.repeat(1500), tautan: '/',
    });
    expect(count).toBe(1);
    const [row] = await prisma.inboxNotification.findMany();
    expect(row.userId).toBe(b.user.id);
    expect(row.isi).toHaveLength(1000);
    expect(nameList(['A'])).toBe('A');
    expect(nameList(['A', 'B', 'C'])).toBe('A, B dan C');
    expect(nameList(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C, dan 2 lainnya');
  });
});
