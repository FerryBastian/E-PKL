import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAspectSettings, saveAspectSettings } from '../../api/evaluations';
import { useAuthStore } from '../../stores/auth';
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

async function openDialog(divisions, props = {}, user = null) {
  setActivePinia(createPinia());
  if (user) useAuthStore().user = user;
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
    expect(wrapper.findAll('[role="tab"]').map((t) => t.text())).toEqual(['Divisi Produksi', 'WS Perakitan', 'WS Pengecatan']);
    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe('Divisi Produksi');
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
      aspekKepribadian: [],
      kompetensiKeahlian: '',
      workshops: [
        { id: 7, aspekPenilaian: [], aspekKepribadian: [], kompetensiKeahlian: '' },
        { id: 8, aspekPenilaian: ['Persiapan permukaan'], aspekKepribadian: [], kompetensiKeahlian: 'Painter' },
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
    expect(wrapper.text()).toContain('Ada nama kompetensi yang sama di divisi Produksi.');
  });

  it('divisi tanpa daftar sendiri langsung terisi kompetensi umum; disimpan tanpa diubah tetap ikut umum', async () => {
    const wrapper = await openDialog([marketing]);
    expect(rowsOf(wrapper, 'kompetensi-divisi')).toEqual(UMUM);
    expect(wrapper.find('[role="tab"]').exists()).toBe(false);
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenLastCalledWith(4, { aspekPenilaian: [], aspekKepribadian: [], kompetensiKeahlian: '', workshops: [] });
    await wrapper.find('#kompetensi-divisi-1').setValue('Presentasi produk');
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenLastCalledWith(4, expect.objectContaining({ aspekPenilaian: ['Keterampilan teknis', 'Presentasi produk'] }));
  });

  it('daftar divisi kosong ditolak sebelum dikirim', async () => {
    const wrapper = await openDialog([produksi]);
    await wrapper.find('[aria-label="Hapus Membaca gambar teknik"]').trigger('click');
    await wrapper.find('[aria-label="Hapus Merakit rangka"]').trigger('click');
    await submit(wrapper);
    expect(saveAspectSettings).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Isi minimal satu kompetensi di divisi Produksi.');
  });

  it('tab workshop: centang Sama dengan divisi menampilkan daftar divisi; dilepas, daftar diisi dari divisi dan bisa diubah', async () => {
    const wrapper = await openDialog([produksi]);
    await wrapper.find('#tab-ws-7').trigger('click');
    const same = wrapper.find('input[type="checkbox"]');
    expect(same.element.checked).toBe(true);
    expect(wrapper.text()).toContain('Peserta WS Perakitan dinilai dengan kompetensi divisi:');
    expect(wrapper.findAll('ol li').map((li) => li.text())).toEqual(['Membaca gambar teknik', 'Merakit rangka']);
    same.element.checked = false;
    await same.trigger('change');
    expect(rowsOf(wrapper, 'kompetensi-ws-7')).toEqual(['Membaca gambar teknik', 'Merakit rangka']);
    await wrapper.find('#kompetensi-ws-7-1').setValue('Merakit rangka dengan jig');
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenCalledWith(3, expect.objectContaining({
      workshops: [
        { id: 7, aspekPenilaian: ['Membaca gambar teknik', 'Merakit rangka dengan jig'], aspekKepribadian: [], kompetensiKeahlian: '' },
        { id: 8, aspekPenilaian: ['Persiapan permukaan'], aspekKepribadian: [], kompetensiKeahlian: 'Painter' },
      ],
    }));
  });

  it('workshop berdaftar sendiri terbuka tanpa centang; panah kanan berpindah tab', async () => {
    const wrapper = await openDialog([produksi]);
    await wrapper.find('#tab-divisi').trigger('keydown', { key: 'End' });
    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe('WS Pengecatan');
    expect(wrapper.find('input[type="checkbox"]').element.checked).toBe(false);
    expect(rowsOf(wrapper, 'kompetensi-ws-8')).toEqual(['Persiapan permukaan']);
    await wrapper.find('#tab-ws-8').trigger('keydown', { key: 'ArrowRight' });
    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe('Divisi Produksi');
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

// Unsur kepribadian per divisi dan workshop (daftar kompetensi klien 2026-11-16, mis. Welding memakai KEAKTIFAN, dst.).
describe('kompetensi penilaian: unsur kepribadian', () => {
  it('divisi tanpa unsur sendiri terisi daftar umum dan tetap ikut umum bila tidak diubah; diubah dikirim apa adanya', async () => {
    const wrapper = await openDialog([produksi]);
    expect(rowsOf(wrapper, 'kepribadian-divisi')).toEqual(['Disiplin']);
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenLastCalledWith(3, expect.objectContaining({ aspekKepribadian: [] }));
    await wrapper.find('#kepribadian-divisi-0').setValue('KEAKTIFAN');
    await button(wrapper, 'Tambah unsur kepribadian').trigger('click');
    await wrapper.find('#kepribadian-divisi-1').setValue('KEJUJURAN');
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenLastCalledWith(3, expect.objectContaining({ aspekKepribadian: ['KEAKTIFAN', 'KEJUJURAN'] }));
  });

  it('workshop berdaftar sendiri menampilkan unsur divisi; diubah disimpan untuk workshop itu saja', async () => {
    const welding = { ...produksi, aspekKepribadian: ['KEAKTIFAN', 'AWARENESS'] };
    const wrapper = await openDialog([welding]);
    await wrapper.findAll('[role="tab"]')[2].trigger('click');
    expect(rowsOf(wrapper, 'kepribadian-ws-8')).toEqual(['KEAKTIFAN', 'AWARENESS']);
    await wrapper.find('#kepribadian-ws-8-1').setValue('KETELITIAN');
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenLastCalledWith(3, expect.objectContaining({
      aspekKepribadian: ['KEAKTIFAN', 'AWARENESS'],
      workshops: [
        { id: 7, aspekPenilaian: [], aspekKepribadian: [], kompetensiKeahlian: '' },
        { id: 8, aspekPenilaian: ['Persiapan permukaan'], aspekKepribadian: ['KEAKTIFAN', 'KETELITIAN'], kompetensiKeahlian: 'Painter' },
      ],
    }));
  });

  it('workshop Sama dengan divisi menyebut unsur kepribadian divisi', async () => {
    const wrapper = await openDialog([produksi]);
    await wrapper.findAll('[role="tab"]')[1].trigger('click');
    expect(wrapper.find('[data-kepribadian-divisi]').text()).toBe('Disiplin');
  });
});

describe('kompetensi penilaian: PIC yang terikat workshop', () => {
  // Server hanya mengirim workshop milik akun, jadi daftar workshop di sini sudah satu.
  const picWorkshop = { id: 5, role: 'divisi', division: { id: 3, name: 'Produksi' }, workshop: { id: 7, name: 'WS Perakitan' } };
  const ownOnly = { ...produksi, workshops: [produksi.workshops[0]] };

  it('hanya mengatur workshopnya: judul memakai nama workshop, tanpa tab dan daftar divisi, dengan penjelasan', async () => {
    const wrapper = await openDialog([ownOnly], {}, picWorkshop);
    expect(wrapper.text()).toContain('Kompetensi penilaian WS Perakitan');
    expect(wrapper.find('[role="tab"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Anda mengatur kompetensi WS Perakitan');
    expect(wrapper.text()).toContain('Peserta WS Perakitan dinilai dengan kompetensi divisi:');
    expect(rowsOf(wrapper, 'kompetensi-divisi')).toEqual([]);
  });

  it('menyimpan hanya workshopnya', async () => {
    const wrapper = await openDialog([ownOnly], {}, picWorkshop);
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenCalledWith(3, expect.objectContaining({ workshops: [{ id: 7, aspekPenilaian: [], aspekKepribadian: [], kompetensiKeahlian: '' }] }));
  });

  it('melepas centang Sama dengan divisi lalu mengubah daftar workshop', async () => {
    const wrapper = await openDialog([ownOnly], {}, picWorkshop);
    const same = wrapper.find('input[type="checkbox"]');
    same.element.checked = false;
    await same.trigger('change');
    await wrapper.find('#kompetensi-ws-7-1').setValue('Merakit rangka dengan jig');
    await submit(wrapper);
    expect(saveAspectSettings).toHaveBeenCalledWith(3, expect.objectContaining({
      workshops: [{ id: 7, aspekPenilaian: ['Membaca gambar teknik', 'Merakit rangka dengan jig'], aspekKepribadian: [], kompetensiKeahlian: '' }],
    }));
  });

  it('workshop yang tidak aktif menampilkan peringatan dan tombol simpan nonaktif', async () => {
    const wrapper = await openDialog([{ ...produksi, workshops: [] }], {}, picWorkshop);
    expect(wrapper.text()).toContain('Workshop WS Perakitan tidak aktif');
    expect(button(wrapper, 'Simpan kompetensi').attributes('disabled')).toBeDefined();
  });

  it('PIC tingkat divisi tetap melihat tab divisi dan semua workshopnya', async () => {
    const wrapper = await openDialog([produksi], {}, { id: 6, role: 'divisi', division: { id: 3, name: 'Produksi' }, workshop: null });
    expect(wrapper.findAll('[role="tab"]').map((t) => t.text())).toEqual(['Divisi Produksi', 'WS Perakitan', 'WS Pengecatan']);
    expect(wrapper.text()).not.toContain('Anda mengatur kompetensi');
  });
});
