import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listDivisions, updateDivision, updateWorkshop } from '../../api/references';
import AspectSettingsDialog from './AspectSettingsDialog.vue';

vi.mock('../../api/references');

const divisions = [
  {
    id: 3, name: 'Produksi', aspekPenilaian: ['Membaca gambar teknik', 'Merakit rangka'],
    workshops: [{ id: 7, name: 'WS Perakitan', aspekPenilaian: null }, { id: 8, name: 'WS Pengecatan', aspekPenilaian: ['Persiapan permukaan'] }],
  },
  { id: 4, name: 'Marketing', aspekPenilaian: null, workshops: [] },
];

async function openDialog() {
  setActivePinia(createPinia());
  const wrapper = mount(AspectSettingsDialog, { props: { open: false }, attachTo: document.body });
  await wrapper.setProps({ open: true });
  await flushPromises();
  return wrapper;
}
const field = (wrapper, label) => wrapper.find(`#${wrapper.findAll('label').find((l) => l.text().startsWith(label)).attributes('for')}`);

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
  listDivisions.mockResolvedValue({ items: structuredClone(divisions) });
  updateDivision.mockResolvedValue({});
  updateWorkshop.mockResolvedValue({});
});

describe('aspek penilaian per divisi dan workshop', () => {
  it('divisi pertama terbuka dengan aspeknya; workshop menyebut ikut divisi atau punya aspek sendiri', async () => {
    const wrapper = await openDialog();
    expect(field(wrapper, 'Kompetensi divisi Marketing').element.value).toBe('');
    const produksi = wrapper.find('input[placeholder="Semua divisi"]');
    await produksi.trigger('focus');
    await produksi.setValue('produ');
    await produksi.trigger('keydown', { key: 'Enter' });
    await flushPromises();
    expect(field(wrapper, 'Kompetensi divisi Produksi').element.value).toBe('Membaca gambar teknik\nMerakit rangka');
    const summaries = wrapper.findAll('summary').map((s) => s.text());
    expect(summaries).toEqual(['WS PerakitanIkut aspek divisi', 'WS Pengecatan1 aspek khusus']);
  });

  it('menyimpan hanya yang berubah: aspek divisi sebagai daftar, workshop yang dikosongkan sebagai daftar kosong', async () => {
    const wrapper = await openDialog();
    const produksi = wrapper.find('input[placeholder="Semua divisi"]');
    await produksi.trigger('focus');
    await produksi.setValue('produ');
    await produksi.trigger('keydown', { key: 'Enter' });
    await flushPromises();
    await field(wrapper, 'Kompetensi divisi Produksi').setValue('Membaca gambar teknik\n  Merakit rangka  \n\nK3 di area produksi');
    await field(wrapper, 'Kompetensi workshop WS Pengecatan').setValue('');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(updateDivision).toHaveBeenCalledWith(3, { aspekPenilaian: ['Membaca gambar teknik', 'Merakit rangka', 'K3 di area produksi'] });
    expect(updateWorkshop).toHaveBeenCalledTimes(1);
    expect(updateWorkshop).toHaveBeenCalledWith(8, { aspekPenilaian: [] });
  });

  it('galat dari server tampil di dialog', async () => {
    updateDivision.mockRejectedValue(Object.assign(new Error('Periksa kembali isian Anda.'), { details: [{ field: 'aspekPenilaian', message: 'Nama aspek tidak boleh sama.' }] }));
    const wrapper = await openDialog();
    await field(wrapper, 'Kompetensi divisi Marketing').setValue('Promosi\npromosi');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.text()).toContain('Nama aspek tidak boleh sama.');
  });

  it('kompetensi keahlian divisi dan workshop ikut tersimpan bila diubah', async () => {
    const wrapper = await openDialog();
    const produksi = wrapper.find('input[placeholder="Semua divisi"]');
    await produksi.trigger('focus');
    await produksi.setValue('produ');
    await produksi.trigger('keydown', { key: 'Enter' });
    await flushPromises();
    await field(wrapper, 'Kompetensi keahlian').setValue('Operator Produksi');
    await field(wrapper, 'Kompetensi keahlian workshop WS Perakitan').setValue('CNC Operator');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(updateDivision).toHaveBeenCalledWith(3, { kompetensiKeahlian: 'Operator Produksi' });
    expect(updateWorkshop).toHaveBeenCalledWith(7, { kompetensiKeahlian: 'CNC Operator' });
  });
});
