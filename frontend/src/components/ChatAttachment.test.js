import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadFile, fileObjectUrl } from '../api/files';
import { useFilePreviewStore } from '../stores/file-preview';
import ChatAttachment from './ChatAttachment.vue';

vi.mock('../api/files');

const image = { id: 5, originalName: 'denah.png', mime: 'image/png', size: 2048 };
const pdf = { id: 6, originalName: 'surat.pdf', mime: 'application/pdf', size: 4096 };
const word = { id: 7, originalName: 'daftar.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size: 8192 };

async function open(file) {
  const wrapper = mount(ChatAttachment, { props: { file } });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  vi.resetAllMocks();
  setActivePinia(createPinia());
  URL.revokeObjectURL = vi.fn();
});

describe('ChatAttachment', () => {
  it('gambar dimuat lewat sesi login, lalu tampil sebagai pratinjau', async () => {
    fileObjectUrl.mockResolvedValue('blob:gambar');
    const wrapper = await open(image);
    expect(fileObjectUrl).toHaveBeenCalledWith(5);
    expect(wrapper.find('img').attributes('src')).toBe('blob:gambar');
  });

  it('pratinjau yang ditekan membuka penampil file', async () => {
    fileObjectUrl.mockResolvedValue('blob:gambar');
    const wrapper = await open(image);
    await wrapper.find('button').trigger('click');
    expect(useFilePreviewStore().target).toMatchObject({ key: 5, name: 'denah.png' });
    expect(downloadFile).not.toHaveBeenCalled();
  });

  it('memberi tahu induknya saat gambar selesai dimuat, karena tinggi chat berubah', async () => {
    fileObjectUrl.mockResolvedValue('blob:gambar');
    const wrapper = await open(image);
    await wrapper.find('img').trigger('load');
    expect(wrapper.emitted('loaded')).toHaveLength(1);
  });

  it('gambar yang gagal dimuat turun menjadi kartu file yang tetap bisa dibuka', async () => {
    fileObjectUrl.mockRejectedValue(new Error('gagal'));
    const wrapper = await open(image);
    expect(wrapper.find('img').exists()).toBe(false);
    await wrapper.find('button').trigger('click');
    expect(useFilePreviewStore().target).toMatchObject({ key: 5 });
  });

  it('Word tidak bisa ditampilkan browser, jadi kartunya langsung mengunduh', async () => {
    const wrapper = await open(word);
    expect(wrapper.text()).toContain('daftar.docx');
    await wrapper.find('button').trigger('click');
    expect(downloadFile).toHaveBeenCalledWith(7, 'daftar.docx');
    expect(useFilePreviewStore().target).toBeNull();
  });

  it('PDF baru dimuat saat dibuka, dan ditekan membuka penampil, bukan mengunduh', async () => {
    const wrapper = await open(pdf);
    expect(fileObjectUrl).not.toHaveBeenCalled();
    expect(wrapper.find('button').attributes('aria-label')).toBe('Buka surat.pdf');
    await wrapper.find('button').trigger('click');
    expect(useFilePreviewStore().target).toMatchObject({ key: 6, name: 'surat.pdf' });
    expect(downloadFile).not.toHaveBeenCalled();
  });

  it('pesan yang dihapus menutup penampil file itu, supaya tidak tertinggal di layar', async () => {
    const wrapper = await open(pdf);
    await wrapper.find('button').trigger('click');
    wrapper.unmount();
    expect(useFilePreviewStore().target).toBeNull();
  });

  it('alamat sementara gambar dilepas saat komponen hilang', async () => {
    fileObjectUrl.mockResolvedValue('blob:gambar');
    const wrapper = await open(image);
    wrapper.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:gambar');
  });
});
