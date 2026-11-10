import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAspectSettings, saveAspectSettings } from '../../api/evaluations';
import AspectSettingsDialog from './AspectSettingsDialog.vue';

vi.mock('../../api/evaluations');

const UMUM = ['Keterampilan teknis', 'Inisiatif'];
const produksi = {
  id: 3, name: 'Produksi', aspekPenilaian: ['Membaca gambar teknik', 'Merakit rangka'], kompetensiKeahlian: null,
  workshops: [
    { id: 7, name: 'WS Perakitan', aspekPenilaian: [], kompetensiKeahlian: null },
    { id: 8, name: 'WS Pengecatan', aspekPenilaian: ['Persiapan permukaan'], kompetensiKeahlian: 'Painter' },
  ],
};
const marketing = { id: 4, name: 'Marketing', aspekPenilaian: [], kompetensiKeahlian: null, workshops: [] };

async function openDialog(divisions, props = {}) {
  setActivePinia(createPinia());
  getAspectSettings.mockResolvedValue({ divisions: structuredClone(divisions), umum: UMUM, kepribadian: ['Disiplin'] });
  const wrapper = mount(AspectSettingsDialog, { props: { open: false, ...props }, attachTo: document.body });
  await wrapper.setProps({ open: true });
  await flushPromises();
  return wrapper;
}
const rowsOf = (wrapper, prefix) => wrapper.findAll(`input[id^="${prefix}-"]`).filter((i) => /-\d+$/.test(i.attributes('id'))).map((i) => i.element.value);
const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text);
const submit = async (wrapper) => {
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
  saveAspectSettings.mockResolvedValue({});
});

describe('kompetensi penilaian: akun Divisi untuk divisinya sendiri', () => {
  it('tanpa pilihan divisi; judul menyebut divisinya; daftar terisi per baris', async () => {
    const wrapper = await openDialog([produksi]);
    expect(wrapper.find('input[placeholder="Semua divisi"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Kompetensi penilaian Produksi');
    expect(rowsOf(wrapper, 'kompetensi-divisi')).toEqual(['Membaca gambar teknik', 'Merakit rangka']);
    expect(wrapper.findAll('summary').map((s) => s.text())).toEqual(['WS PerakitanIkut kompetensi divisi', 'WS PengecatanPainter, 1 kompetensi khusus']);
  });

  it('tambah, ubah, urutkan, dan hapus baris, lalu simpan seluruh divisi beserta workshop-nya', async () => {
    const wrapper = await openDialog([produksi]);
    await button(wrapper, 'Tambah kompetensi').trigger('click');
    await wrapper.find('#kompetensi-divisi-2').setValue('  K3 di area produksi ');
    await wrapper.find('#kompetensi-divisi-naik-2').trigger('click');
    expect(rowsOf(wrapper, 'kompetensi-divisi')).toEqual(['Membaca gambar teknik', '  K3 di area produksi ', 'Merakit rangka']);
    await wrapper.find('[aria-label="Hapus Membaca gambar teknik"]').trigger('click');
    // Baris kosong diabaikan saat disimpan.
    await button(wrapper, 'Tambah kompetensi').trigger('click');
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenCalledWith(3, {
      aspekPenilaian: ['K3 di area produksi', 'Merakit rangka'],
      kompetensiKeahlian: '',
      workshops: [
        { id: 7, aspekPenilaian: [], kompetensiKeahlian: '' },
        { id: 8, aspekPenilaian: ['Persiapan permukaan'], kompetensiKeahlian: 'Painter' },
      ],
    });
    expect(wrapper.emitted('saved')).toHaveLength(1);
  });

  it('nama kembar ditandai dan tidak dikirim', async () => {
    const wrapper = await openDialog([produksi]);
    await button(wrapper, 'Tambah kompetensi').trigger('click');
    await wrapper.find('#kompetensi-divisi-2').setValue('merakit rangka');
    expect(wrapper.text()).toContain('Sama dengan nomor 2.');
    expect(wrapper.find('#kompetensi-divisi-2').attributes('aria-invalid')).toBe('true');
    await submit(wrapper);
    expect(saveAspectSettings).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Ada nama kompetensi yang sama di Produksi.');
  });

  it('daftar kosong menyebut kompetensi umum yang berlaku dan bisa disalin sebagai titik awal', async () => {
    const wrapper = await openDialog([marketing]);
    expect(wrapper.text()).toContain('Saat ini peserta dinilai dengan kompetensi umum: Keterampilan teknis, Inisiatif.');
    await button(wrapper, 'Salin kompetensi umum untuk diubah').trigger('click');
    expect(rowsOf(wrapper, 'kompetensi-divisi')).toEqual(UMUM);
  });

  it('galat dari server tampil di dialog', async () => {
    saveAspectSettings.mockRejectedValue(Object.assign(new Error('Periksa kembali isian Anda.'), { details: [{ field: 'aspekPenilaian', message: 'Paling banyak 12 kompetensi.' }] }));
    const wrapper = await openDialog([produksi]);
    await submit(wrapper);
    expect(wrapper.text()).toContain('Paling banyak 12 kompetensi.');
  });
});

describe('kompetensi penilaian: HRD memilih divisi', () => {
  it('divisi dari form nilai langsung terbuka; pilihan divisi tersedia', async () => {
    const wrapper = await openDialog([marketing, produksi], { divisionId: 3 });
    expect(wrapper.find('input[placeholder="Semua divisi"]').exists()).toBe(true);
    expect(rowsOf(wrapper, 'kompetensi-divisi')).toEqual(['Membaca gambar teknik', 'Merakit rangka']);
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenCalledWith(3, expect.objectContaining({ aspekPenilaian: ['Membaca gambar teknik', 'Merakit rangka'] }));
  });
});
