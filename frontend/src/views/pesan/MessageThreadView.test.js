import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMyChat, getThread } from '../../api/messages';
import { useAuthStore } from '../../stores/auth';
import MessageThreadView from './MessageThreadView.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ params: { id: 7 } }) }));
vi.mock('../../api/messages');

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

async function open(user) {
  setActivePinia(createPinia());
  useAuthStore().user = user;
  const wrapper = mount(MessageThreadView, { global: { stubs: { RouterLink: true } } });
  await flushPromises();
  return wrapper;
}
const labelled = (wrapper) => wrapper.findAll('article').filter((a) => a.text().includes('Terbaca')).map((a) => a.text());

describe('status terbaca di chat', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  it('instansi melihat Terbaca hanya di pesan sendiri terakhir yang sudah dibaca HRD', async () => {
    getMyChat.mockResolvedValue(chat({ hrdReadAt: '2026-11-04T01:02:00.000Z' }));
    const labels = labelled(await open(guru));
    expect(labels).toHaveLength(1);
    expect(labels[0]).toContain('Mau tanya MOU.');
  });

  it('HRD belum melihat Terbaca sebelum instansi membuka chat', async () => {
    getThread.mockResolvedValue(chat({ hrdReadAt: '2026-11-04T01:02:00.000Z' }));
    expect(labelled(await open(hrd))).toEqual([]);
  });

  it('Terbaca muncul lewat polling tanpa pesan baru', async () => {
    getThread.mockResolvedValue(chat());
    const wrapper = await open(hrd);
    expect(labelled(wrapper)).toEqual([]);

    getThread.mockResolvedValue(chat({ instansiReadAt: '2026-11-04T01:02:00.000Z' }));
    vi.advanceTimersByTime(15000);
    await flushPromises();
    expect(labelled(wrapper)[0]).toContain('Silakan.');
  });
});
