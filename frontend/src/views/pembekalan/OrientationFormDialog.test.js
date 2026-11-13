import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createOrientation, updateOrientation } from '../../api/orientations';
import OrientationFormDialog from './OrientationFormDialog.vue';

vi.mock('../../api/orientations');

const session = {
  id: 4, tanggal: '2099-01-10', waktu: '08:30', lokasi: 'Ruang Training', kontakNama: 'Bu Ani', kontakNomor: '0812-0000-1111', catatan: null,
  attendees: [{ id: 1, kehadiran: 'diundang' }, { id: 2, kehadiran: 'diundang' }],
};
const open = async (props = {}) => {
  const wrapper = mount(OrientationFormDialog, { props: { open: false, ...props }, attachTo: document.body });
  await wrapper.setProps({ open: true });
  await flushPromises();
  return wrapper;
};
const field = (wrapper, label) => wrapper.find(`#${wrapper.findAll('label').find((l) => l.text().startsWith(label)).attributes('for')}`);

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
});

describe('formulir sesi pembekalan', () => {
  it('mengubah sesi hanya mengirim isian yang berubah, supaya peserta tidak diberi tahu perubahan yang tidak ada', async () => {
    updateOrientation.mockResolvedValue({ ...session, lokasi: 'Aula Gedung B' });
    const wrapper = await open({ session });
    expect(wrapper.text()).toContain('2 peserta yang sudah diundang menerima pemberitahuan jadwal baru');
    await field(wrapper, 'Lokasi').setValue('Aula Gedung B');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(updateOrientation).toHaveBeenCalledWith(4, { lokasi: 'Aula Gedung B' });
    expect(wrapper.emitted('saved')[0][0].lokasi).toBe('Aula Gedung B');
  });

  it('menyimpan tanpa perubahan menutup dialog tanpa memanggil API', async () => {
    const wrapper = await open({ session });
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(updateOrientation).not.toHaveBeenCalled();
    expect(wrapper.emitted('update:open').at(-1)).toEqual([false]);
  });

  it('membuat sesi baru dan menampilkan galat per isian dari server', async () => {
    createOrientation.mockRejectedValue(Object.assign(new Error('Periksa kembali isian Anda.'), { details: [{ field: 'tanggal', message: 'Pilih tanggal hari ini atau yang akan datang.' }] }));
    const wrapper = await open();
    expect(wrapper.text()).toContain('Buat sesi pembekalan');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(createOrientation).toHaveBeenCalled();
    expect(wrapper.text()).toContain('Pilih tanggal hari ini atau yang akan datang.');
  });
});
