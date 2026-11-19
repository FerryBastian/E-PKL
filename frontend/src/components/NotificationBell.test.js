import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getInboxUnread, listInbox, markAllInboxRead, markInboxRead } from '../api/notifications';
import { useAuthStore } from '../stores/auth';
import NotificationBell from './NotificationBell.vue';

const push = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/beranda' }), useRouter: () => ({ push }) }));
vi.mock('../api/notifications', () => ({
  getInboxUnread: vi.fn(), listInbox: vi.fn(), markInboxRead: vi.fn(), markAllInboxRead: vi.fn(),
}));

const item = (id, extra = {}) => ({
  id, judul: `Judul ${id}`, isi: `Isi ${id}`, tautan: `/kebutuhan/${id}`, readAt: null, createdAt: new Date().toISOString(), perusahaan: null, ...extra,
});

let wrapper;
async function mountBell(role = 'divisi') {
  useAuthStore().user = { id: 1, role };
  wrapper = mount(NotificationBell, { attachTo: document.body });
  await flushPromises();
}
const trigger = () => wrapper.find('button[aria-controls]');
const panel = () => wrapper.find('[role="region"]');
async function openPanel() {
  await trigger().trigger('click');
  await flushPromises();
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  getInboxUnread.mockResolvedValue({ belumDibaca: 2 });
  listInbox.mockResolvedValue({ items: [item(2), item(1, { readAt: '2026-11-19T01:00:00Z' })], adaLagi: false, belumDibaca: 1 });
  markInboxRead.mockResolvedValue({ belumDibaca: 0 });
  markAllInboxRead.mockResolvedValue({ belumDibaca: 0 });
});
afterEach(() => wrapper.unmount());

describe('NotificationBell', () => {
  it('menampilkan jumlah belum dibaca di tombol dan labelnya', async () => {
    await mountBell();
    expect(trigger().text()).toBe('2');
    expect(trigger().attributes('aria-label')).toBe('Notifikasi, 2 belum dibaca');
    expect(panel().isVisible()).toBe(false);
  });

  it('daftar baru diambil saat panel dibuka; yang belum dibaca ditandai untuk pembaca layar', async () => {
    await mountBell();
    expect(listInbox).not.toHaveBeenCalled();
    await openPanel();
    expect(panel().isVisible()).toBe(true);
    expect(trigger().attributes('aria-expanded')).toBe('true');
    const rows = panel().findAll('li');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain('Belum dibaca: Judul 2');
    expect(rows[1].text()).not.toContain('Belum dibaca');
    expect(rows[0].text()).toContain('Baru saja');
  });

  it('menekan notifikasi menandainya dibaca, menutup panel, dan membuka halamannya', async () => {
    await mountBell();
    await openPanel();
    await panel().findAll('li button')[0].trigger('click');
    await flushPromises();
    expect(markInboxRead).toHaveBeenCalledWith(2);
    expect(push).toHaveBeenCalledWith('/kebutuhan/2');
    expect(panel().isVisible()).toBe(false);
    expect(trigger().text()).toBe('');

    // Notifikasi yang sudah dibaca tidak dikirim ulang ke server.
    await openPanel();
    await panel().findAll('li button')[1].trigger('click');
    expect(markInboxRead).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenLastCalledWith('/kebutuhan/1');
  });

  it('tandai semua dibaca mengosongkan penanda', async () => {
    await mountBell();
    await openPanel();
    const readAll = panel().findAll('button').find((b) => b.text() === 'Tandai semua dibaca');
    await readAll.trigger('click');
    await flushPromises();
    expect(markAllInboxRead).toHaveBeenCalled();
    expect(trigger().text()).toBe('');
    expect(panel().text()).not.toContain('Belum dibaca');
    expect(panel().findAll('button').some((b) => b.text() === 'Tandai semua dibaca')).toBe(false);
  });

  it('keadaan kosong, gagal dengan coba lagi, dan memuat yang lebih lama', async () => {
    listInbox.mockResolvedValueOnce({ items: [], adaLagi: false, belumDibaca: 0 });
    await mountBell();
    await openPanel();
    expect(panel().text()).toContain('Belum ada notifikasi.');

    await trigger().trigger('click');
    listInbox.mockRejectedValueOnce(new Error('offline'));
    await openPanel();
    expect(panel().find('[role="alert"]').text()).toContain('Notifikasi gagal dimuat');
    listInbox.mockResolvedValueOnce({ items: [item(5)], adaLagi: true, belumDibaca: 1 });
    await panel().findAll('button').find((b) => b.text() === 'Coba lagi').trigger('click');
    await flushPromises();
    listInbox.mockResolvedValueOnce({ items: [item(4)], adaLagi: false, belumDibaca: 1 });
    await panel().findAll('button').find((b) => b.text() === 'Muat notifikasi lebih lama').trigger('click');
    await flushPromises();
    expect(listInbox).toHaveBeenLastCalledWith(5);
    expect(panel().findAll('li')).toHaveLength(2);
    expect(panel().text()).not.toContain('Muat notifikasi lebih lama');
  });

  it('Escape menutup panel dan mengembalikan fokus; klik di luar juga menutup', async () => {
    await mountBell();
    await openPanel();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await flushPromises();
    expect(panel().isVisible()).toBe(false);
    expect(document.activeElement).toBe(trigger().element);
    await openPanel();
    document.body.click();
    await flushPromises();
    expect(panel().isVisible()).toBe(false);
  });

  it('perusahaan asal hanya ditulis untuk akun yang tidak terikat satu perusahaan', async () => {
    listInbox.mockResolvedValue({ items: [item(3, { perusahaan: { kode: 'bmi', namaSingkat: 'BMI' } })], adaLagi: false, belumDibaca: 1 });
    await mountBell('pemohon');
    await openPanel();
    expect(panel().text()).toContain('BMI');
    wrapper.unmount();
    await mountBell('hrd');
    await openPanel();
    expect(panel().text()).not.toContain('BMI');
  });
});
