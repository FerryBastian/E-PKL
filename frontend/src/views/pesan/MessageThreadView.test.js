import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMyChat, getThread } from '../../api/messages';
import { subscribeChat } from '../../lib/chat-events';
import { useAuthStore } from '../../stores/auth';
import MessageThreadView from './MessageThreadView.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ params: { id: 7 } }) }));
vi.mock('../../api/messages');
vi.mock('../../lib/chat-events');

const hrd = { id: 1, name: 'Bu HRD', role: 'hrd' };
const guru = { id: 2, name: 'Pak Guru', role: 'pemohon' };
const chat = (patch) => ({
  id: 7,
  status: 'menunggu_hrd',
  school: { id: 3, name: 'SMK Pesan' },
  hrdReadAt: null,
  instansiReadAt: null,
  messages: [
    { id: 10, isi: 'Halo HRD.', createdAt: '2026-11-04T01:00:00.000Z', author: guru },
    { id: 11, isi: 'Mau tanya MOU.', createdAt: '2026-11-04T01:01:00.000Z', author: guru },
    { id: 12, isi: 'Silakan.', createdAt: '2026-11-04T01:02:00.000Z', author: hrd },
  ],
  ...patch,
});

const mounted = [];
async function open(user) {
  setActivePinia(createPinia());
  useAuthStore().user = user;
  const wrapper = mount(MessageThreadView, { global: { stubs: { RouterLink: true } } });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}
beforeEach(() => subscribeChat.mockReturnValue(vi.fn()));
afterEach(() => mounted.splice(0).forEach((wrapper) => wrapper.unmount()));
const fire = async (threadId) => {
  subscribeChat.mock.calls.at(-1)[1](threadId);
  await flushPromises();
};
const setVisibility = (value) => Object.defineProperty(document, 'visibilityState', { value, configurable: true });
const ticks = (wrapper) => wrapper.findAll('article').map((a) => a.find('svg').exists() ? a.find('svg').attributes('aria-label') : null);

describe('centang status di chat', () => {
  afterEach(() => vi.resetAllMocks());

  it('instansi: pesan yang sudah dibaca HRD Terbaca, sesudahnya Terkirim, pesan HRD tanpa centang', async () => {
    getMyChat.mockResolvedValue(chat({ hrdReadAt: '2026-11-04T01:00:00.000Z' }));
    expect(ticks(await open(guru))).toEqual(['Terbaca', 'Terkirim', null]);
  });

  it('satu centang dan dua centang memakai ikon yang berbeda', async () => {
    getMyChat.mockResolvedValue(chat({ hrdReadAt: '2026-11-04T01:00:00.000Z' }));
    const [read, sent] = (await open(guru)).findAll('article svg path').map((p) => p.attributes('d'));
    expect(read).not.toBe(sent);
  });

  it('HRD: waktu baca HRD sendiri tidak membuat pesannya Terbaca', async () => {
    getThread.mockResolvedValue(chat({ hrdReadAt: '2026-11-04T01:02:00.000Z' }));
    expect(ticks(await open(hrd))).toEqual([null, null, 'Terkirim']);
  });

  it('centang berubah menjadi Terbaca saat event masuk tanpa pesan baru', async () => {
    getThread.mockResolvedValue(chat());
    const wrapper = await open(hrd);
    expect(ticks(wrapper)).toEqual([null, null, 'Terkirim']);

    getThread.mockResolvedValue(chat({ instansiReadAt: '2026-11-04T01:02:00.000Z' }));
    await fire(7);
    expect(ticks(wrapper)).toEqual([null, null, 'Terbaca']);
  });
});

describe('pembaruan lewat SSE', () => {
  afterEach(() => {
    setVisibility('visible');
    vi.resetAllMocks();
  });

  it('tidak lagi memakai polling: tanpa event, chat tidak diambil ulang', async () => {
    vi.useFakeTimers();
    getThread.mockResolvedValue(chat());
    await open(hrd);
    const calls = getThread.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60000);
    expect(getThread).toHaveBeenCalledTimes(calls);
    vi.useRealTimers();
  });

  it('HRD mengabaikan event percakapan lain', async () => {
    getThread.mockResolvedValue(chat());
    await open(hrd);
    const calls = getThread.mock.calls.length;
    await fire(99);
    expect(getThread).toHaveBeenCalledTimes(calls);
  });

  it('event tersambung (tanpa id) selalu mengambil ulang, supaya yang terlewat saat putus ikut terambil', async () => {
    getThread.mockResolvedValue(chat());
    await open(hrd);
    const calls = getThread.mock.calls.length;
    await fire(undefined);
    expect(getThread).toHaveBeenCalledTimes(calls + 1);
  });

  it('instansi menerima event dengan id apa pun, karena stream-nya hanya milik instansi itu', async () => {
    getMyChat.mockResolvedValue(chat({ id: null, messages: [] }));
    await open(guru);
    const calls = getMyChat.mock.calls.length;
    await fire(12);
    expect(getMyChat).toHaveBeenCalledTimes(calls + 1);
  });

  it('tab di latar belakang tidak mengambil data, jadi tidak dihitung membaca, sampai tab terlihat lagi', async () => {
    getThread.mockResolvedValue(chat());
    await open(hrd);
    const calls = getThread.mock.calls.length;

    setVisibility('hidden');
    await fire(7);
    expect(getThread).toHaveBeenCalledTimes(calls);

    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await flushPromises();
    expect(getThread).toHaveBeenCalledTimes(calls + 1);
  });

  it('respons lama yang datang belakangan tidak menimpa data yang lebih baru', async () => {
    const base = chat().messages;
    const baru = (id) => ({ id, isi: `Pesan ${id}`, createdAt: '2026-11-04T01:03:00.000Z', author: guru });
    getThread.mockResolvedValue(chat());
    const wrapper = await open(hrd);

    let finishOld;
    getThread.mockReturnValueOnce(new Promise((resolve) => { finishOld = resolve; }));
    await fire(7);
    getThread.mockResolvedValueOnce(chat({ messages: [...base, baru(13), baru(14)] }));
    await fire(7);
    finishOld(chat({ messages: [...base, baru(13)] }));
    await flushPromises();
    expect(wrapper.findAll('article')).toHaveLength(5);
  });

  it('berhenti berlangganan saat panel ditutup', async () => {
    const stop = vi.fn();
    subscribeChat.mockReturnValue(stop);
    getThread.mockResolvedValue(chat());
    await open(hrd);
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
