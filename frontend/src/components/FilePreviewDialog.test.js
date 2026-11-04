import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveBlob } from '../api/files';
import { useFilePreviewStore } from '../stores/file-preview';
import FilePreviewDialog from './FilePreviewDialog.vue';

vi.mock('../api/files', () => ({ saveBlob: vi.fn() }));

const stubs = { BaseDialog: { props: ['open', 'title'], emits: ['update:open'], template: '<div v-if="open" data-dialog><h2>{{ title }}</h2><slot /><slot name="footer" /></div>' } };
const pdf = new Blob(['%PDF'], { type: 'application/pdf' });
const png = new Blob(['x'], { type: 'image/png' });
const docx = new Blob(['x'], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });

let wrapper;
let preview;
async function show(load, name = 'surat.pdf', key = 5) {
  preview.open({ key, name, load });
  await flushPromises();
}
const button = (name) => wrapper.findAll('button').find((b) => b.text().includes(name));

beforeEach(() => {
  setActivePinia(createPinia());
  preview = useFilePreviewStore();
  URL.createObjectURL = vi.fn(() => 'blob:berkas');
  URL.revokeObjectURL = vi.fn();
  Object.defineProperty(navigator, 'pdfViewerEnabled', { value: true, configurable: true });
  wrapper = mount(FilePreviewDialog, { global: { stubs } });
});
afterEach(() => {
  wrapper.unmount();
  vi.clearAllMocks();
});

describe('FilePreviewDialog', () => {
  it('tertutup sampai ada file yang dibuka', () => {
    expect(wrapper.find('[data-dialog]').exists()).toBe(false);
  });

  it('PDF tampil di modal, bukan terunduh', async () => {
    await show(() => Promise.resolve(pdf));
    expect(wrapper.find('h2').text()).toBe('surat.pdf');
    expect(wrapper.find('iframe').attributes('src')).toBe('blob:berkas');
    expect(saveBlob).not.toHaveBeenCalled();
  });

  it('gambar tampil sebagai gambar', async () => {
    await show(() => Promise.resolve(png), 'ktm.png');
    expect(wrapper.find('img').attributes('src')).toBe('blob:berkas');
    expect(wrapper.find('iframe').exists()).toBe(false);
  });

  it('tombol Unduh menyimpan file yang sudah dimuat, tanpa mengambil ulang', async () => {
    const load = vi.fn().mockResolvedValue(pdf);
    await show(load);
    await button('Unduh').trigger('click');
    expect(saveBlob).toHaveBeenCalledWith(pdf, 'surat.pdf');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('menampilkan keadaan memuat', async () => {
    preview.open({ key: 5, name: 'surat.pdf', load: () => new Promise(() => {}) });
    await flushPromises();
    expect(wrapper.text()).toContain('Memuat file');
    expect(button('Unduh')).toBeUndefined();
  });

  it('gagal dimuat: menyebut masalahnya dan bisa dicoba lagi', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('putus')).mockResolvedValue(pdf);
    await show(load);
    expect(wrapper.text()).toContain('tidak dapat dimuat');
    await button('Coba lagi').trigger('click');
    await flushPromises();
    expect(wrapper.find('iframe').exists()).toBe(true);
  });

  it('browser tanpa penampil PDF mendapat penjelasan dan Unduh, bukan kotak kosong', async () => {
    Object.defineProperty(navigator, 'pdfViewerEnabled', { value: false, configurable: true });
    await show(() => Promise.resolve(pdf));
    expect(wrapper.find('iframe').exists()).toBe(false);
    expect(wrapper.text()).toContain('tidak bisa menampilkan PDF');
    expect(button('Unduh')).toBeTruthy();
  });

  it('jenis lain tidak ditampilkan, tetapi tetap bisa diunduh', async () => {
    await show(() => Promise.resolve(docx), 'data.docx');
    expect(wrapper.text()).toContain('tidak bisa ditampilkan');
    expect(button('Unduh')).toBeTruthy();
  });

  it('alamat sementara dilepas saat ditutup', async () => {
    await show(() => Promise.resolve(pdf));
    preview.close();
    await flushPromises();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:berkas');
    expect(wrapper.find('[data-dialog]').exists()).toBe(false);
  });

  it('jawaban yang terlambat dari file lama tidak menimpa file baru', async () => {
    let finishOld;
    preview.open({ key: 1, name: 'lama.pdf', load: () => new Promise((resolve) => { finishOld = resolve; }) });
    await flushPromises();
    await show(() => Promise.resolve(png), 'baru.png', 2);
    finishOld(pdf);
    await flushPromises();
    expect(wrapper.find('img').exists()).toBe(true);
    expect(wrapper.find('iframe').exists()).toBe(false);
  });

  it('file yang ditutup sebelum selesai dimuat tidak meninggalkan alamat sementara', async () => {
    let finish;
    preview.open({ key: 1, name: 'a.pdf', load: () => new Promise((resolve) => { finish = resolve; }) });
    await flushPromises();
    preview.close();
    finish(pdf);
    await flushPromises();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});

describe('useFilePreviewStore.closeIf', () => {
  it('hanya menutup file yang dimaksud, mis. lampiran chat yang dihapus pengirimnya', () => {
    preview.open({ key: 5, name: 'a.pdf', load: vi.fn() });
    preview.closeIf(9);
    expect(preview.target).not.toBeNull();
    preview.closeIf(5);
    expect(preview.target).toBeNull();
  });
});
