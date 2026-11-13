import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { getCompany, getDataForm } from '../../api/public';
import DataFormView from './DataFormView.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ params: { token: 'abc' } }) }));
vi.mock('../../api/public');

// Minta lengkapi data (2026-11-13): peserta yang PKL-nya sudah berjalan memperbarui datanya lewat form yang sama.
const form = (patch = {}) => ({
  company: { kode: 'dtech' }, kodePeserta: 'PKL-2026-0063', mode: 'pembaruan', nama: 'Abimanyu', nisnNim: null, email: null,
  sekolah: 'SMK Penerbangan', penempatan: 'Design', tanggalMasuk: '2026-01-05', tanggalSelesai: '2026-12-30',
  data: { phone: '81572131096', nikTersimpan: '•••• 0001', noRekeningTersimpan: '•••• 2532', bankName: 'Bank Rakyat Indonesia (BRI)' },
  documents: [], banks: ['Bank Rakyat Indonesia (BRI)'], ...patch,
});
async function open(patch) {
  setActivePinia(createPinia());
  getCompany.mockResolvedValue({ nama: 'PT DTech Inovasi Indonesia' });
  getDataForm.mockResolvedValue(form(patch));
  const wrapper = mount(DataFormView, { global: { stubs: { LocalFileField: true } } });
  await flushPromises();
  return wrapper;
}

describe('form data diri mode pembaruan', () => {
  it('menjelaskan bahwa data lama sudah terisi, NIK tersimpan tampil tersamar, dan email kosong dijelaskan', async () => {
    const wrapper = await open();
    expect(wrapper.text()).toContain('Data yang sudah tercatat di HRD sudah terisi di formulir ini.');
    expect(wrapper.text()).toContain('NIK tersimpan: •••• 0001. Kosongkan bila tidak berubah.');
    expect(wrapper.text()).toContain('Belum ada email yang tercatat.');
    expect(wrapper.find('#d-hp').element.value).toBe('81572131096');
    expect(wrapper.find('#d-nik').element.value).toBe('');
  });

  it('pengisian pertama memakai kalimat lama dan NISN yang ada terisi', async () => {
    const wrapper = await open({ mode: 'lengkapi', nisnNim: '0081234567', email: 'siswa@uji.test', data: { nikTersimpan: null } });
    expect(wrapper.text()).toContain('Isi semua bagian lalu tekan Kirim data diri');
    expect(wrapper.find('#d-nisn').element.value).toBe('0081234567');
    expect(wrapper.text()).toContain('16 angka sesuai KTP atau Kartu Keluarga.');
  });
});
