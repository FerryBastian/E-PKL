import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { fileObjectUrl } from '../../api/files';
import { deleteChatMessage, getMyChat, getThread, sendMyMessage, signalTyping } from '../../api/messages';
import { subscribeChat, subscribeTyping } from '../../lib/chat-events';
import { useAuthStore } from '../../stores/auth';
import MessageThreadView from './MessageThreadView.vue';

const route = reactive({ params: { id: 7 } });
vi.mock('vue-router', () => ({ useRoute: () => route }));
vi.mock('../../api/files');
vi.mock('../../api/messages');
vi.mock('../../lib/chat-events');
vi.mock('../../lib/upload-rules', () => ({ loadUploadRules: () => Promise.resolve({ maxSizeMb: 5 }), formatSize: (n) => `${n} B` }));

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
beforeEach(() => {
  subscribeChat.mockReturnValue(vi.fn());
  subscribeTyping.mockReturnValue(vi.fn());
  signalTyping.mockResolvedValue();
});
// Hook describe me-reset mock lebih dulu, padahal melepas komponen masih bisa mengirim sinyal berhenti mengetik.
afterEach(() => {
  signalTyping.mockResolvedValue();
  mounted.splice(0).forEach((wrapper) => wrapper.unmount());
});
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

describe('catatan dibaca HRD', () => {
  afterEach(() => vi.resetAllMocks());
  const marked = { handledAt: '2026-11-04T02:00:00.000Z', handler: hrd };

  it('tampil selama percakapan masih ditangani', async () => {
    getThread.mockResolvedValue(chat({ ...marked, status: 'ditangani' }));
    expect((await open(hrd)).text()).toContain('Dibaca oleh Bu HRD pada');
  });

  it('hilang saat instansi mengirim pesan baru, walau waktu tandanya tetap tersimpan', async () => {
    getThread.mockResolvedValue(chat({ ...marked, status: 'menunggu_hrd' }));
    expect((await open(hrd)).text()).not.toContain('Dibaca oleh');
  });

  it('instansi juga melihatnya, dengan keterangan HRD', async () => {
    getMyChat.mockResolvedValue(chat({ ...marked, status: 'ditangani' }));
    expect((await open(guru)).text()).toContain('Dibaca oleh Bu HRD (HRD) pada');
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

describe('lampiran di chat', () => {
  const png = (name = 'foto.png') => new File(['x'], name, { type: 'image/png' });
  const pdf = (name = 'surat.pdf') => new File(['x'], name, { type: 'application/pdf' });
  const pick = async (wrapper, files) => {
    const input = wrapper.find('input[type=file]');
    Object.defineProperty(input.element, 'files', { value: files, configurable: true });
    await input.trigger('change');
    await flushPromises();
  };
  const sendButton = (wrapper) => wrapper.find('button[aria-label="Kirim"]');
  beforeEach(() => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:uji'), revokeObjectURL: vi.fn() }));
    getMyChat.mockResolvedValue(chat());
    sendMyMessage.mockImplementation(async () => chat());
  });
  afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    route.params.id = 7;
    vi.resetAllMocks();
  });

  it('tombol Kirim aktif untuk file tanpa teks', async () => {
    const wrapper = await open(guru);
    expect(sendButton(wrapper).attributes('disabled')).toBeDefined();
    await pick(wrapper, [png()]);
    expect(wrapper.text()).toContain('foto.png');
    expect(sendButton(wrapper).attributes('disabled')).toBeUndefined();
  });

  it('beberapa file terkirim berurutan sebagai pesan sendiri, dengan keterangan di file pertama', async () => {
    const wrapper = await open(guru);
    const [a, b] = [png(), pdf()];
    await pick(wrapper, [a, b]);
    await wrapper.find('#kolom-balasan').setValue('Ini berkasnya');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(sendMyMessage.mock.calls).toEqual([['Ini berkasnya', a], ['', b]]);
    expect(wrapper.find('#kolom-balasan').element.value).toBe('');
    expect(wrapper.text()).not.toContain('surat.pdf');
  });

  it('teks tanpa file tetap terkirim seperti biasa', async () => {
    const wrapper = await open(guru);
    await wrapper.find('#kolom-balasan').setValue('Halo');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(sendMyMessage.mock.calls).toEqual([['Halo', undefined]]);
  });

  it('file yang gagal terkirim tetap menunggu bersama pesan galatnya, yang sudah terkirim tidak diulang', async () => {
    const wrapper = await open(guru);
    const [a, b] = [png(), pdf()];
    sendMyMessage.mockResolvedValueOnce(chat()).mockRejectedValueOnce(new Error('Ukuran file melebihi batas yang diizinkan.'));
    await pick(wrapper, [a, b]);
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.text()).toContain('Ukuran file melebihi batas');
    expect(wrapper.text()).toContain('surat.pdf');
    sendMyMessage.mockResolvedValue(chat());
    sendMyMessage.mockClear();
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(sendMyMessage.mock.calls).toEqual([['', b]]);
  });

  it('jenis file yang tidak didukung ditolak sebelum dikirim', async () => {
    const wrapper = await open(guru);
    await pick(wrapper, [new File(['x'], 'skrip.exe', { type: 'application/x-msdownload' })]);
    expect(wrapper.text()).toContain('skrip.exe tidak bisa dikirim');
    expect(sendButton(wrapper).attributes('disabled')).toBeDefined();
  });

  it('paling banyak lima file sekali kirim', async () => {
    const wrapper = await open(guru);
    await pick(wrapper, Array.from({ length: 6 }, (_, i) => png(`f${i}.png`)));
    expect(wrapper.text()).toContain('Maksimal 5 file');
    expect(wrapper.text()).toContain('f4.png');
    expect(wrapper.text()).not.toContain('f5.png');
  });

  it('file yang menunggu bisa dibatalkan', async () => {
    const wrapper = await open(guru);
    await pick(wrapper, [png()]);
    await wrapper.find('button[aria-label="Hapus foto.png"]').trigger('click');
    expect(wrapper.text()).not.toContain('foto.png');
  });

  it('gambar yang ditempel masuk sebagai lampiran, teks biasa tidak', async () => {
    const wrapper = await open(guru);
    const area = wrapper.find('#kolom-balasan');
    await area.trigger('paste', { clipboardData: { files: [] } });
    await area.trigger('paste', { clipboardData: { files: [png('tempel.png')] } });
    await flushPromises();
    expect(wrapper.text()).toContain('tempel.png');
  });

  describe('gambar yang selesai dimuat', () => {
    const withImage = () => chat({ messages: [{ id: 10, isi: '', createdAt: '2026-11-04T01:00:00.000Z', author: guru, file: { id: 5, originalName: 'a.png', mime: 'image/png', size: 10 } }] });
    const size = (el, top) => Object.defineProperties(el, { scrollHeight: { value: 900, configurable: true }, clientHeight: { value: 100, configurable: true }, scrollTop: { value: top, writable: true, configurable: true } });
    async function setup() {
      fileObjectUrl.mockResolvedValue('blob:a');
      getMyChat.mockResolvedValue(withImage());
      const wrapper = await open(guru);
      return { wrapper, log: wrapper.find('[role=log]') };
    }

    it('chat yang sedang di paling bawah tetap di paling bawah', async () => {
      const { wrapper, log } = await setup();
      size(log.element, 300);
      await wrapper.find('article img').trigger('load');
      await flushPromises();
      expect(log.element.scrollTop).toBe(900);
    });

    it('pengguna yang sedang membaca pesan lama tidak ditarik ke bawah', async () => {
      const { wrapper, log } = await setup();
      size(log.element, 100);
      await log.trigger('scroll');
      await wrapper.find('article img').trigger('load');
      await flushPromises();
      expect(log.element.scrollTop).toBe(100);
    });
  });

  it('file yang menunggu dibuang saat berpindah ke instansi lain', async () => {
    getThread.mockResolvedValue(chat());
    const wrapper = await open(hrd);
    await pick(wrapper, [pdf('rahasia.pdf')]);
    expect(wrapper.text()).toContain('rahasia.pdf');
    route.params.id = 8;
    await flushPromises();
    expect(wrapper.text()).not.toContain('rahasia.pdf');
  });

  it('file yang diseret ke chat masuk sebagai lampiran', async () => {
    const wrapper = await open(guru);
    await wrapper.find('[data-area-chat]').trigger('drop', { dataTransfer: { files: [pdf('seret.pdf')] } });
    await flushPromises();
    expect(wrapper.text()).toContain('seret.pdf');
  });
});

describe('hapus pesan', () => {
  const rekan = { id: 3, name: 'Bu Rekan', role: 'pemohon' };
  const deleted = (id, author) => ({ id, isi: '', file: null, deletedAt: '2026-11-04T02:00:00.000Z', createdAt: '2026-11-04T01:00:00.000Z', author });
  const removeButtons = (wrapper) => wrapper.findAll('button[aria-label^="Hapus pesan"]');
  const confirm = (wrapper) => wrapper.findAll('dialog button').find((b) => b.text() === 'Hapus pesan');
  const openConfirm = async (wrapper, index = 0) => {
    await removeButtons(wrapper)[index].trigger('click');
    await flushPromises();
  };
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
    HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
  });
  afterEach(() => vi.resetAllMocks());

  it('tombol hapus hanya ada di pesan milik akun ini', async () => {
    getMyChat.mockResolvedValue(chat());
    expect(removeButtons(await open(guru))).toHaveLength(2);
    expect(removeButtons(await open(rekan))).toHaveLength(0);
  });

  it('pesan yang sudah dihapus tampil sebagai tanda tanpa tombol hapus dan tanpa centang', async () => {
    getMyChat.mockResolvedValue(chat({ messages: [deleted(10, guru)] }));
    const wrapper = await open(guru);
    expect(wrapper.find('article').text()).toContain('Pesan dihapus');
    expect(removeButtons(wrapper)).toHaveLength(0);
    expect(ticks(wrapper)).toEqual([null]);
  });

  it('pesan baru terhapus setelah dikonfirmasi', async () => {
    getMyChat.mockResolvedValue(chat());
    deleteChatMessage.mockResolvedValue(chat({ messages: [deleted(10, guru)] }));
    const wrapper = await open(guru);
    await openConfirm(wrapper);
    expect(deleteChatMessage).not.toHaveBeenCalled();
    await confirm(wrapper).trigger('click');
    await flushPromises();
    expect(deleteChatMessage).toHaveBeenCalledWith(false, 10);
    expect(wrapper.find('article').text()).toContain('Pesan dihapus');
  });

  it('konfirmasi cukup satu kalimat, juga untuk pesan berfile', async () => {
    const withFile = { id: 10, isi: '', createdAt: '2026-11-04T01:00:00.000Z', author: guru, file: { id: 5, originalName: 'kk-salah.png', mime: 'image/png', size: 10 } };
    fileObjectUrl.mockResolvedValue('blob:x');
    getMyChat.mockResolvedValue(chat({ messages: [withFile] }));
    const wrapper = await open(guru);
    await openConfirm(wrapper);
    const text = wrapper.find('dialog[open]').text();
    expect(text).toContain('Yakin ingin menghapus pesan ini?');
    expect(text).not.toContain('kk-salah.png');
  });

  it('gagal menghapus: pesan galat tampil di dialog dan pesannya tetap ada', async () => {
    getMyChat.mockResolvedValue(chat());
    deleteChatMessage.mockRejectedValue(new Error('Hanya pengirim yang bisa menghapus pesan ini.'));
    const wrapper = await open(guru);
    await openConfirm(wrapper);
    await confirm(wrapper).trigger('click');
    await flushPromises();
    expect(wrapper.find('dialog[open]').text()).toContain('Hanya pengirim');
    expect(wrapper.find('article').text()).toContain('Halo HRD.');
  });

  it('pesan yang dihapus pihak lain langsung berubah lewat SSE, walau jumlah pesannya sama', async () => {
    getThread.mockResolvedValue(chat());
    const wrapper = await open(hrd);
    getThread.mockResolvedValue(chat({ messages: [deleted(10, guru), ...chat().messages.slice(1)] }));
    await fire(7);
    expect(wrapper.find('article').text()).toContain('Pesan dihapus');
  });
});

describe('kamera di chat', () => {
  const pointer = (coarse) => { window.matchMedia = vi.fn((query) => ({ matches: query.includes('coarse') ? coarse : !coarse })); };
  const stubs = { RouterLink: true, CameraDialog: { props: ['open'], emits: ['captured', 'pick-file', 'update:open'], template: '<div v-if="open" data-kamera />' } };
  async function openWith(user) {
    setActivePinia(createPinia());
    useAuthStore().user = user;
    const wrapper = mount(MessageThreadView, { global: { stubs } });
    mounted.push(wrapper);
    await flushPromises();
    return wrapper;
  }
  const cameraButton = (wrapper) => wrapper.find('button[aria-label="Ambil foto"]');
  afterEach(() => vi.resetAllMocks());

  it('tersedia di kedua sisi chat', async () => {
    pointer(false);
    getMyChat.mockResolvedValue(chat());
    getThread.mockResolvedValue(chat());
    expect(cameraButton(await openWith(guru)).exists()).toBe(true);
    expect(cameraButton(await openWith(hrd)).exists()).toBe(true);
  });

  it('laptop membuka kamera di dalam aplikasi', async () => {
    pointer(false);
    getMyChat.mockResolvedValue(chat());
    const wrapper = await openWith(guru);
    await cameraButton(wrapper).trigger('click');
    expect(wrapper.find('[data-kamera]').exists()).toBe(true);
  });

  it('HP membuka aplikasi kamera bawaan lewat input capture', async () => {
    pointer(true);
    getMyChat.mockResolvedValue(chat());
    const wrapper = await openWith(guru);
    const input = wrapper.find('input[capture="environment"]');
    expect(input.exists()).toBe(true);
    const click = vi.spyOn(input.element, 'click').mockImplementation(() => {});
    await cameraButton(wrapper).trigger('click');
    expect(click).toHaveBeenCalled();
    expect(wrapper.find('[data-kamera]').exists()).toBe(false);
  });

  it('foto dari kamera masuk ke daftar file yang menunggu, belum terkirim', async () => {
    pointer(false);
    getMyChat.mockResolvedValue(chat());
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const wrapper = await openWith(guru);
    await cameraButton(wrapper).trigger('click');
    wrapper.findComponent(stubs.CameraDialog).vm.$emit('captured', new File(['x'], 'foto-20261104-090507.jpg', { type: 'image/jpeg' }));
    await flushPromises();
    expect(wrapper.text()).toContain('foto-20261104-090507.jpg');
    expect(sendMyMessage).not.toHaveBeenCalled();
  });
});

describe('emoji di chat', () => {
  const stubs = { RouterLink: true, CameraDialog: true, EmojiPicker: { props: ['disabled'], emits: ['pick'], template: '<i data-emoji />', methods: { close() { closes.count += 1; } } } };
  const closes = { count: 0 };
  async function openWith(user) {
    setActivePinia(createPinia());
    useAuthStore().user = user;
    const wrapper = mount(MessageThreadView, { attachTo: document.body, global: { stubs } });
    mounted.push(wrapper);
    await flushPromises();
    return wrapper;
  }
  const pick = async (wrapper, value, keyboard = false) => {
    wrapper.findComponent(stubs.EmojiPicker).vm.$emit('pick', value, { keyboard });
    await flushPromises();
  };
  const box = (wrapper) => wrapper.find('#kolom-balasan');
  beforeEach(() => {
    closes.count = 0;
    window.matchMedia = vi.fn(() => ({ matches: true }));
  });
  afterEach(() => vi.resetAllMocks());

  it('tersedia di kedua sisi chat', async () => {
    getMyChat.mockResolvedValue(chat());
    getThread.mockResolvedValue(chat());
    expect((await openWith(guru)).find('[data-emoji]').exists()).toBe(true);
    expect((await openWith(hrd)).find('[data-emoji]').exists()).toBe(true);
  });

  it('emoji masuk di posisi kursor, bukan di akhir teks, dan kursor berada sesudahnya', async () => {
    getMyChat.mockResolvedValue(chat());
    const wrapper = await openWith(guru);
    await box(wrapper).setValue('Terima kasih banyak');
    box(wrapper).element.setSelectionRange(12, 12);
    await pick(wrapper, '🙏');
    expect(box(wrapper).element.value).toBe('Terima kasih🙏 banyak');
    expect(box(wrapper).element.selectionStart).toBe(14);
  });

  it('teks yang sedang dipilih diganti oleh emoji', async () => {
    getMyChat.mockResolvedValue(chat());
    const wrapper = await openWith(guru);
    await box(wrapper).setValue('Halo dunia');
    box(wrapper).element.setSelectionRange(5, 10);
    await pick(wrapper, '👋');
    expect(box(wrapper).element.value).toBe('Halo 👋');
  });

  it('beberapa emoji berurutan masuk berurutan', async () => {
    getMyChat.mockResolvedValue(chat());
    const wrapper = await openWith(guru);
    await pick(wrapper, '👍');
    await pick(wrapper, '🎉');
    expect(box(wrapper).element.value).toBe('👍🎉');
  });

  it('dengan kursor, fokus kembali ke kolom ketik; lewat keyboard tetap di panel', async () => {
    getMyChat.mockResolvedValue(chat());
    const wrapper = await openWith(guru);
    await pick(wrapper, '👍', true);
    expect(document.activeElement).not.toBe(box(wrapper).element);
    await pick(wrapper, '👍');
    expect(document.activeElement).toBe(box(wrapper).element);
  });

  it('di layar sentuh fokus tidak dipindah, supaya keyboard HP tidak muncul', async () => {
    window.matchMedia = vi.fn(() => ({ matches: false }));
    getMyChat.mockResolvedValue(chat());
    const wrapper = await openWith(guru);
    await pick(wrapper, '👍');
    expect(document.activeElement).not.toBe(box(wrapper).element);
  });

  it('pesan berisi emoji saja bisa dikirim, dan panel ditutup', async () => {
    getMyChat.mockResolvedValue(chat());
    sendMyMessage.mockResolvedValue(chat());
    const wrapper = await openWith(guru);
    await pick(wrapper, '👍');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(sendMyMessage.mock.calls[0][0]).toBe('👍');
    expect(closes.count).toBe(1);
  });
});

describe('sinyal mengetik', () => {
  const box = (wrapper) => wrapper.find('#kolom-balasan');
  const type = async (wrapper, value) => {
    await box(wrapper).setValue(value);
    await flushPromises();
  };
  const incoming = async (patch = {}) => {
    subscribeTyping.mock.calls.at(-1)[0]({ threadId: 7, typing: { id: 1, name: 'Bu HRD', active: true }, ...patch });
    await flushPromises();
  };
  const bubble = (wrapper) => wrapper.find('[data-typing]');
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    subscribeTyping.mockReturnValue(vi.fn());
    signalTyping.mockResolvedValue();
    subscribeChat.mockReturnValue(vi.fn());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  describe('sebagai pengetik', () => {
    it('sinyal dikirim saat mulai mengetik, lalu paling sering tiap tiga detik', async () => {
      getMyChat.mockResolvedValue(chat());
      const wrapper = await open(guru);
      await type(wrapper, 'H');
      await type(wrapper, 'Ha');
      await type(wrapper, 'Hal');
      expect(signalTyping).toHaveBeenCalledTimes(1);
      expect(signalTyping).toHaveBeenCalledWith(false, 7, true);
      vi.advanceTimersByTime(3000);
      await type(wrapper, 'Halo');
      expect(signalTyping).toHaveBeenCalledTimes(2);
    });

    it('menghapus semua teks mengirim berhenti, sekali saja', async () => {
      getMyChat.mockResolvedValue(chat());
      const wrapper = await open(guru);
      await type(wrapper, 'H');
      await type(wrapper, '');
      await type(wrapper, '');
      expect(signalTyping.mock.calls).toEqual([[false, 7, true], [false, 7, false]]);
    });

    it('spasi saja tidak terhitung mengetik', async () => {
      getMyChat.mockResolvedValue(chat());
      await type(await open(guru), '   ');
      expect(signalTyping).not.toHaveBeenCalled();
    });

    it('HRD memakai id chat yang dibuka', async () => {
      getThread.mockResolvedValue(chat());
      await type(await open(hrd), 'H');
      expect(signalTyping).toHaveBeenCalledWith(true, 7, true);
    });

    it('chat instansi yang belum dimulai tidak mengirim sinyal', async () => {
      getMyChat.mockResolvedValue(chat({ id: null, messages: [] }));
      await type(await open(guru), 'H');
      expect(signalTyping).not.toHaveBeenCalled();
    });

    it('sinyal yang gagal tidak mengganggu pengetikan', async () => {
      getMyChat.mockResolvedValue(chat());
      signalTyping.mockRejectedValue(new Error('putus'));
      const wrapper = await open(guru);
      await type(wrapper, 'H');
      expect(wrapper.find('#galat-balasan').exists()).toBe(false);
    });

    it('menutup chat saat masih mengetik mengirim berhenti', async () => {
      getMyChat.mockResolvedValue(chat());
      const wrapper = await open(guru);
      await type(wrapper, 'H');
      wrapper.unmount();
      mounted.splice(mounted.indexOf(wrapper), 1);
      expect(signalTyping).toHaveBeenLastCalledWith(false, 7, false);
    });

    it('berpindah instansi mengirim berhenti ke chat sebelumnya', async () => {
      getThread.mockResolvedValue(chat());
      const wrapper = await open(hrd);
      await type(wrapper, 'H');
      getThread.mockResolvedValue(chat({ id: 8 }));
      route.params.id = 8;
      await flushPromises();
      expect(signalTyping).toHaveBeenLastCalledWith(true, 7, false);
      route.params.id = 7;
      await flushPromises();
    });
  });

  describe('sebagai penerima', () => {
    it('gelembung tampil dengan nama dan teks untuk pembaca layar', async () => {
      getMyChat.mockResolvedValue(chat());
      const wrapper = await open(guru);
      expect(bubble(wrapper).exists()).toBe(false);
      await incoming();
      expect(bubble(wrapper).text()).toContain('Bu HRD');
      expect(bubble(wrapper).text()).toContain('sedang mengetik');
    });

    it('chat lain diabaikan', async () => {
      getThread.mockResolvedValue(chat());
      const wrapper = await open(hrd);
      await incoming({ threadId: 99 });
      expect(bubble(wrapper).exists()).toBe(false);
    });

    it('hilang saat lawan bicara berhenti', async () => {
      getMyChat.mockResolvedValue(chat());
      const wrapper = await open(guru);
      await incoming();
      await incoming({ typing: { id: 1, name: 'Bu HRD', active: false } });
      expect(bubble(wrapper).exists()).toBe(false);
    });

    it('hilang sendiri bila sinyal berhenti datang, mis. tab lawan bicara tertutup', async () => {
      getMyChat.mockResolvedValue(chat());
      const wrapper = await open(guru);
      await incoming();
      vi.advanceTimersByTime(5900);
      await flushPromises();
      expect(bubble(wrapper).exists()).toBe(true);
      await incoming();
      vi.advanceTimersByTime(5900);
      await flushPromises();
      expect(bubble(wrapper).exists()).toBe(true);
      vi.advanceTimersByTime(200);
      await flushPromises();
      expect(bubble(wrapper).exists()).toBe(false);
    });

    it('hilang saat pesannya tiba', async () => {
      getMyChat.mockResolvedValue(chat());
      const wrapper = await open(guru);
      await incoming({ typing: { id: 9, name: 'Pak Admin', active: true } });
      const admin = { id: 9, name: 'Pak Admin', role: 'admin' };
      getMyChat.mockResolvedValue(chat({ messages: [...chat().messages, { id: 13, isi: 'Halo.', createdAt: '2026-11-04T01:03:00.000Z', author: admin }] }));
      await fire(7);
      expect(bubble(wrapper).exists()).toBe(false);
    });

    it('dua orang mengetik: dua nama dalam satu gelembung', async () => {
      getThread.mockResolvedValue(chat());
      const wrapper = await open(hrd);
      await incoming({ typing: { id: 2, name: 'Pak Guru', active: true } });
      await incoming({ typing: { id: 3, name: 'Bu Rekan', active: true } });
      expect(wrapper.findAll('[data-typing]')).toHaveLength(1);
      expect(bubble(wrapper).text()).toContain('Pak Guru, Bu Rekan');
    });

    it('berpindah chat membersihkan gelembung', async () => {
      getThread.mockResolvedValue(chat());
      const wrapper = await open(hrd);
      await incoming({ typing: { id: 2, name: 'Pak Guru', active: true } });
      getThread.mockResolvedValue(chat({ id: 8 }));
      route.params.id = 8;
      await flushPromises();
      expect(bubble(wrapper).exists()).toBe(false);
      route.params.id = 7;
      await flushPromises();
    });
  });
});
