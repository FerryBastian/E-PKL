import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadFile, fileObjectUrl } from '../api/files';
import ChatAttachment from './ChatAttachment.vue';

vi.mock('../api/files');
vi.mock('../lib/upload-rules', () => ({ formatSize: (n) => `${n} B` }));

const stubs = { BaseDialog: { props: ['open', 'title'], template: '<div v-if="open" data-dialog><slot /><slot name="footer" /></div>' } };
const open = (file) => mount(ChatAttachment, { props: { file }, global: { stubs } });
const image = { id: 5, originalName: 'denah.png', mime: 'image/png', size: 2048 };
const pdf = { id: 6, originalName: 'surat.pdf', mime: 'application/pdf', size: 4096 };
const word = { id: 7, originalName: 'nilai.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size: 4096 };

describe('ChatAttachment', () => {
  beforeEach(() => vi.stubGlobal('URL', Object.assign(URL, { revokeObjectURL: vi.fn() })));
  afterEach(() => vi.resetAllMocks());

  it('gambar dimuat lewat sesi login, lalu tampil sebagai pratinjau', async () => {
    fileObjectUrl.mockResolvedValue('blob:denah');
    const wrapper = open(image);
    await flushPromises();
    expect(fileObjectUrl).toHaveBeenCalledWith(5);
    expect(wrapper.find('img').attributes()).toMatchObject({ src: 'blob:denah', alt: 'denah.png' });
  });

  it('pratinjau yang diklik membesar, dan bisa diunduh', async () => {
    fileObjectUrl.mockResolvedValue('blob:denah');
    const wrapper = open(image);
    await flushPromises();
    await wrapper.find('button[aria-label="Perbesar denah.png"]').trigger('click');
    expect(wrapper.find('[data-dialog] img').exists()).toBe(true);
    await wrapper.findAll('[data-dialog] button').find((b) => b.text().includes('Unduh')).trigger('click');
    expect(downloadFile).toHaveBeenCalledWith(5, 'denah.png');
  });

  it('memberi tahu induknya saat gambar selesai dimuat, karena tinggi chat berubah', async () => {
    fileObjectUrl.mockResolvedValue('blob:denah');
    const wrapper = open(image);
    await flushPromises();
    await wrapper.find('img').trigger('load');
    expect(wrapper.emitted('loaded')).toHaveLength(1);
  });

  it('gambar yang gagal dimuat turun menjadi kartu file, jadi tetap bisa diunduh', async () => {
    fileObjectUrl.mockRejectedValue(new Error('gagal'));
    const wrapper = open(image);
    await flushPromises();
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.text()).toContain('denah.png');
  });

  it('Word tidak bisa ditampilkan browser, jadi kartunya langsung mengunduh', async () => {
    const wrapper = open(word);
    await flushPromises();
    expect(wrapper.text()).toContain('nilai.docx');
    expect(wrapper.text()).toContain('4096 B');
    await wrapper.find('button').trigger('click');
    expect(downloadFile).toHaveBeenCalledWith(7, 'nilai.docx');
    expect(wrapper.find('[data-dialog]').exists()).toBe(false);
  });

  describe('PDF', () => {
    const openPdf = async () => {
      fileObjectUrl.mockResolvedValue('blob:surat');
      const wrapper = open(pdf);
      await flushPromises();
      return wrapper;
    };
    afterEach(() => vi.unstubAllGlobals());

    it('file baru dimuat saat dibuka, bukan saat chat tampil', async () => {
      await openPdf();
      expect(fileObjectUrl).not.toHaveBeenCalled();
    });

    it('klik membuka modal berisi PDF, bukan mengunduh', async () => {
      const wrapper = await openPdf();
      await wrapper.find('button[aria-label="Buka surat.pdf"]').trigger('click');
      await flushPromises();
      expect(downloadFile).not.toHaveBeenCalled();
      expect(wrapper.find('[data-dialog] iframe').attributes()).toMatchObject({ src: 'blob:surat', title: 'surat.pdf' });
    });

    it('modal punya tombol Unduh', async () => {
      const wrapper = await openPdf();
      await wrapper.find('button[aria-label="Buka surat.pdf"]').trigger('click');
      await flushPromises();
      await wrapper.findAll('[data-dialog] button').find((b) => b.text().includes('Unduh')).trigger('click');
      expect(downloadFile).toHaveBeenCalledWith(6, 'surat.pdf');
    });

    it('membuka ulang tidak mengambil file dua kali', async () => {
      const wrapper = await openPdf();
      const card = wrapper.find('button[aria-label="Buka surat.pdf"]');
      await card.trigger('click');
      await flushPromises();
      await card.trigger('click');
      await flushPromises();
      expect(fileObjectUrl).toHaveBeenCalledTimes(1);
    });

    it('browser tanpa penampil PDF mendapat penjelasan dan Unduh, bukan kotak kosong', async () => {
      vi.stubGlobal('navigator', { pdfViewerEnabled: false });
      const wrapper = await openPdf();
      await wrapper.find('button[aria-label="Buka surat.pdf"]').trigger('click');
      await flushPromises();
      expect(wrapper.find('[data-dialog] iframe').exists()).toBe(false);
      expect(wrapper.find('[data-dialog]').text()).toContain('tidak bisa menampilkan PDF');
      expect(wrapper.findAll('[data-dialog] button').some((b) => b.text().includes('Unduh'))).toBe(true);
    });

    it('PDF yang gagal dimuat menyebut masalahnya dan tetap menawarkan Unduh', async () => {
      fileObjectUrl.mockRejectedValue(new Error('gagal'));
      const wrapper = open(pdf);
      await wrapper.find('button[aria-label="Buka surat.pdf"]').trigger('click');
      await flushPromises();
      expect(wrapper.find('[data-dialog]').text()).toContain('tidak dapat dimuat');
      expect(wrapper.findAll('[data-dialog] button').some((b) => b.text().includes('Unduh'))).toBe(true);
    });

    it('alamat sementara dilepas saat komponen hilang', async () => {
      const wrapper = await openPdf();
      await wrapper.find('button[aria-label="Buka surat.pdf"]').trigger('click');
      await flushPromises();
      wrapper.unmount();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:surat');
    });
  });

  it('alamat sementara gambar dilepas saat komponen hilang', async () => {
    fileObjectUrl.mockResolvedValue('blob:denah');
    const wrapper = open(image);
    await flushPromises();
    wrapper.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:denah');
  });
});
