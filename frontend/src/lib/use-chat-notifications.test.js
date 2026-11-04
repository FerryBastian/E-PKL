import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';
import { getChatUnread } from '../api/messages';
import { useAuthStore } from '../stores/auth';
import { useChatInboxStore } from '../stores/chat-inbox';
import { useToastStore } from '../stores/toast';
import { subscribeChat } from './chat-events';
import { useChatNotifications } from './use-chat-notifications';

const route = reactive({ name: 'beranda', params: {}, fullPath: '/beranda' });
vi.mock('vue-router', () => ({ useRoute: () => route }));
vi.mock('../api/messages');
vi.mock('./chat-events');

const latest = { id: 50, threadId: 7, schoolName: 'SMK Contoh', authorName: 'Pak Guru', isi: 'Mau tanya MOU.' };
const hrd = { id: 1, role: 'hrd' };
const guru = { id: 2, role: 'pemohon', school: { id: 3 } };

let wrapper;
async function start(user, first = { count: 0, latest: null }) {
  setActivePinia(createPinia());
  useAuthStore().user = user;
  getChatUnread.mockResolvedValue(first);
  subscribeChat.mockReturnValue(vi.fn());
  wrapper = mount({ setup() { useChatNotifications(); return () => null; } });
  await flushPromises();
}
const event = async (data) => {
  getChatUnread.mockResolvedValue(data);
  subscribeChat.mock.calls.at(-1)[1](7);
  await flushPromises();
};

describe('useChatNotifications', () => {
  beforeEach(() => {
    Object.assign(route, { name: 'beranda', params: {}, fullPath: '/beranda' });
    document.title = 'Beranda | E-PKL';
  });
  afterEach(() => {
    wrapper?.unmount();
    vi.resetAllMocks();
  });

  it('pesan yang sudah menunggu saat halaman dibuka hanya masuk penanda, tanpa toast', async () => {
    await start(hrd, { count: 3, latest });
    expect(useChatInboxStore().count).toBe(3);
    expect(useToastStore().items).toEqual([]);
  });

  it('pesan baru memunculkan toast yang menaut ke chat itu', async () => {
    await start(hrd);
    await event({ count: 1, latest });
    expect(useChatInboxStore().count).toBe(1);
    expect(useToastStore().items).toHaveLength(1);
    expect(useToastStore().items[0]).toMatchObject({ message: 'Pesan baru dari SMK Contoh', detail: 'Mau tanya MOU.', to: { name: 'pesan-instansi-detail', params: { id: 7 } } });
  });

  it('instansi menerima toast atas nama HRD yang menaut ke Chat HRD', async () => {
    await start(guru);
    await event({ count: 1, latest: { ...latest, authorName: 'Bu Rina' } });
    expect(useToastStore().items[0]).toMatchObject({ message: 'Pesan baru dari HRD', to: { name: 'pesan-hrd' } });
  });

  it('chat yang sedang terbuka tidak memunculkan toast', async () => {
    Object.assign(route, { name: 'pesan-instansi-detail', params: { id: '7' } });
    await start(hrd);
    await event({ count: 1, latest });
    expect(useToastStore().items).toEqual([]);
  });

  it('HRD yang membuka chat instansi lain tetap mendapat toast', async () => {
    Object.assign(route, { name: 'pesan-instansi-detail', params: { id: '9' } });
    await start(hrd);
    await event({ count: 1, latest });
    expect(useToastStore().items).toHaveLength(1);
  });

  it('pesan kedua dari instansi yang sama tetap memberi tahu walau jumlah instansinya tidak naik', async () => {
    await start(hrd);
    await event({ count: 1, latest });
    useToastStore().items.splice(0);
    await event({ count: 1, latest: { ...latest, id: 51, isi: 'Satu lagi.' } });
    expect(useChatInboxStore().count).toBe(1);
    expect(useToastStore().items[0]).toMatchObject({ detail: 'Satu lagi.' });
  });

  it('event tanpa pesan baru (tanda baca) tidak memunculkan toast', async () => {
    await start(hrd, { count: 2, latest });
    await event({ count: 2, latest });
    await event({ count: 0, latest: null });
    expect(useChatInboxStore().count).toBe(0);
    expect(useToastStore().items).toEqual([]);
  });

  it('membaca chat terbaru membuat pesan lama jadi yang terakhir, dan itu bukan pesan baru', async () => {
    await start(hrd, { count: 2, latest: { ...latest, id: 60 } });
    await event({ count: 1, latest: { ...latest, id: 40, threadId: 8 } });
    expect(useChatInboxStore().count).toBe(1);
    expect(useToastStore().items).toEqual([]);
  });

  it('pesan baru sesudah semua terbaca tetap memberi tahu', async () => {
    await start(hrd, { count: 1, latest });
    await event({ count: 0, latest: null });
    await event({ count: 1, latest: { ...latest, id: 52 } });
    expect(useToastStore().items).toHaveLength(1);
  });

  it('respons lama yang datang belakangan tidak menimpa jumlah terbaru', async () => {
    await start(hrd);
    let finishOld;
    getChatUnread.mockReturnValueOnce(new Promise((resolve) => { finishOld = resolve; }));
    subscribeChat.mock.calls.at(-1)[1](7);
    await event({ count: 0, latest: null });
    finishOld({ count: 5, latest });
    await flushPromises();
    expect(useChatInboxStore().count).toBe(0);
  });

  it('jumlah tampil di judul tab, dan hilang saat sudah terbaca', async () => {
    await start(hrd);
    await event({ count: 2, latest });
    expect(document.title).toBe('(2) Beranda | E-PKL');
    await event({ count: 0, latest: null });
    expect(document.title).toBe('Beranda | E-PKL');
  });

  it('judul baru dari perpindahan halaman ikut diberi jumlah', async () => {
    await start(hrd, { count: 2, latest });
    document.title = 'Surat | E-PKL';
    route.fullPath = '/surat';
    await nextTick();
    await nextTick();
    expect(document.title).toBe('(2) Surat | E-PKL');
  });

  it('admin dan superadmin mendapat pemberitahuan seperti HRD', async () => {
    await start({ id: 3, role: 'admin' });
    expect(subscribeChat).toHaveBeenCalledWith(true, expect.any(Function), { restart: true });
    await event({ count: 1, latest });
    expect(useChatInboxStore().count).toBe(1);
    expect(useToastStore().items[0]).toMatchObject({ message: 'Pesan baru dari SMK Contoh', to: { name: 'pesan-instansi-detail', params: { id: 7 } } });
  });

  it('toast ditarik bila pesannya dihapus pengirim, supaya isinya tidak tertinggal di layar', async () => {
    await start(hrd);
    await event({ count: 1, latest });
    expect(useToastStore().items).toHaveLength(1);
    await event({ count: 0, latest: null });
    expect(useToastStore().items).toHaveLength(0);
  });

  it('toast tetap ada bila yang berubah hanya centang, dan pesan yang lebih baru tidak menariknya', async () => {
    await start(hrd);
    await event({ count: 1, latest });
    await event({ count: 1, latest });
    expect(useToastStore().items).toHaveLength(1);
    await event({ count: 1, latest: { ...latest, id: 51, isi: 'Tambahan.' } });
    expect(useToastStore().items).toHaveLength(1);
    expect(useToastStore().items[0].detail).toBe('Tambahan.');
  });

  it('peran lain tidak berlangganan', async () => {
    await start({ id: 4, role: 'divisi' });
    expect(subscribeChat).not.toHaveBeenCalled();
    expect(getChatUnread).not.toHaveBeenCalled();
  });

  it('akun instansi yang belum terhubung tidak berlangganan, lalu mulai begitu terhubung', async () => {
    await start({ id: 2, role: 'pemohon', school: null });
    expect(subscribeChat).not.toHaveBeenCalled();
    useAuthStore().user = guru;
    await flushPromises();
    expect(subscribeChat).toHaveBeenCalledTimes(1);
  });

  it('Ganti akun dari instansi ke HRD memuat jumlah dan stream milik akun baru', async () => {
    await start(guru);
    const oldStop = subscribeChat.mock.results.at(-1).value;
    getChatUnread.mockClear();
    getChatUnread.mockResolvedValue({ count: 1, latest });

    useAuthStore().user = hrd;
    await flushPromises();

    expect(oldStop).toHaveBeenCalledTimes(1);
    expect(getChatUnread).toHaveBeenCalledWith(true);
    expect(subscribeChat).toHaveBeenLastCalledWith(true, expect.any(Function), { restart: true });
    expect(useChatInboxStore().count).toBe(1);
    expect(useToastStore().items).toEqual([]);
  });

  it('Ganti akun antarinstansi juga berganti, karena kanalnya berbeda', async () => {
    await start(guru, { count: 1, latest });
    useAuthStore().user = { id: 9, role: 'pemohon', school: { id: 4 } };
    getChatUnread.mockResolvedValue({ count: 0, latest: null });
    await flushPromises();
    expect(subscribeChat).toHaveBeenCalledTimes(2);
    expect(useChatInboxStore().count).toBe(0);
  });

  it('Ganti akun dari HRD ke Divisi menutup penanda', async () => {
    await start(hrd, { count: 2, latest });
    const oldStop = subscribeChat.mock.results.at(-1).value;
    useAuthStore().user = { id: 4, role: 'divisi' };
    await flushPromises();
    expect(oldStop).toHaveBeenCalledTimes(1);
    expect(useChatInboxStore().count).toBe(0);
  });

  it('Ganti akun dari superadmin ke HRD memuat hitungan milik HRD', async () => {
    await start({ id: 3, role: 'admin' }, { count: 0, latest: null });
    getChatUnread.mockResolvedValue({ count: 2, latest });
    useAuthStore().user = hrd;
    await flushPromises();
    expect(subscribeChat).toHaveBeenCalledTimes(2);
    expect(useChatInboxStore().count).toBe(2);
  });

  it('memuat ulang profil akun yang sama tidak membuka koneksi baru', async () => {
    await start(guru);
    useAuthStore().user = { ...guru, name: 'Nama baru' };
    await flushPromises();
    expect(subscribeChat).toHaveBeenCalledTimes(1);
  });

  it('keluar dari kerangka aplikasi menutup langganan dan mengosongkan penanda', async () => {
    await start(hrd, { count: 2, latest });
    const stop = subscribeChat.mock.results.at(-1).value;
    wrapper.unmount();
    wrapper = null;
    expect(stop).toHaveBeenCalledTimes(1);
    expect(useChatInboxStore().count).toBe(0);
    expect(document.title).toBe('Beranda | E-PKL');
  });
});
