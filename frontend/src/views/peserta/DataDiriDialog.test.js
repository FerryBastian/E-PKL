import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateParticipant } from '../../api/participants';
import DataDiriDialog from './DataDiriDialog.vue';

vi.mock('../../api/participants');

const participant = {
  id: 7, nama: 'Abimanyu', nik: null, namaKtp: null, tanggalLahir: null, phone: '85641043092', email: null,
  noRekening: '603901026370533', bankName: 'BRI', namaPemilikRekening: 'ABIMANYU', nisnNim: null, alamat: null, phoneWali: null,
};
async function open() {
  const wrapper = mount(DataDiriDialog, { props: { participant, open: false }, attachTo: document.body });
  await wrapper.setProps({ open: true });
  await flushPromises();
  return wrapper;
}
const input = (wrapper, label) => {
  const id = wrapper.findAll('label').find((l) => l.text().startsWith(label)).attributes('for');
  return wrapper.find(`#${id}`);
};

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
});

describe('Ubah data diri oleh HRD', () => {
  it('isian persis kolom sheet DATA DIRI PKL, dikelompokkan seperti sheet', async () => {
    const wrapper = await open();
    expect(wrapper.findAll('legend').map((l) => l.text())).toEqual(['Data BPJS', 'Uang saku', 'Identitas sertifikat', 'Kontak darurat']);
    const labels = wrapper.findAll('label').map((l) => l.text().split('\n')[0].trim());
    expect(labels).toEqual(['NIK', 'Nama (sesuai KTP/KK)', 'Tanggal lahir', 'Nomor HP', 'Email', 'No rekening', 'Bank', 'A.n', 'NISN', 'Alamat', 'Nomor HP ortu']);
    expect(input(wrapper, 'No rekening').element.value).toBe('603901026370533');
    wrapper.unmount();
  });

  it('hanya isian yang berubah yang dikirim; mengosongkan isian mengirim string kosong', async () => {
    updateParticipant.mockResolvedValue({ ...participant, nik: '3201010101010001', bankName: null });
    const wrapper = await open();
    await input(wrapper, 'NIK').setValue('3201010101010001');
    await input(wrapper, 'Bank').setValue('');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(updateParticipant).toHaveBeenCalledWith(7, { nik: '3201010101010001', bankName: '' });
    expect(wrapper.emitted('saved')).toHaveLength(1);
    wrapper.unmount();
  });

  it('galat dari server tampil di isiannya', async () => {
    updateParticipant.mockRejectedValue(Object.assign(new Error('Periksa kembali isian Anda.'), { details: [{ field: 'nik', message: 'NIK berisi 16 angka.' }] }));
    const wrapper = await open();
    await input(wrapper, 'NIK').setValue('1234');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.text()).toContain('NIK berisi 16 angka.');
    expect(input(wrapper, 'NIK').attributes('aria-invalid')).toBe('true');
    wrapper.unmount();
  });
});
