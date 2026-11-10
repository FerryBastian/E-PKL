import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getActiveCompany, updateActiveCompany, updateNumberFormats } from '../../api/companies';
import { useAuthStore } from '../../stores/auth';
import CompanyProfileSection from './CompanyProfileSection.vue';

vi.mock('../../api/companies');

const bmi = {
  id: 2, kode: 'bmi', nama: '[NAMA PT BMI]', namaSingkat: 'BMI', alamat: '[ALAMAT BMI]', kota: '[KOTA BMI]', mapsUrl: null,
  tema: 'merah', penandaTangan: '[NAMA PENANDA TANGAN BMI]', jabatanPenandaTangan: '[JABATAN PENANDA TANGAN BMI]',
};
const open = async () => {
  const wrapper = mount(CompanyProfileSection);
  await flushPromises();
  return wrapper;
};
const input = (wrapper, label) => wrapper.find(`#${wrapper.findAll('label').find((l) => l.text().startsWith(label)).attributes('for')}`);

beforeEach(() => {
  vi.clearAllMocks();
  setActivePinia(createPinia());
  const auth = useAuthStore();
  auth.user = { id: 1, role: 'admin', companies: [{ kode: 'bmi', namaSingkat: 'BMI' }] };
  auth.reloadProfile = vi.fn().mockResolvedValue();
  localStorage.setItem('epkl-perusahaan', 'bmi');
});

describe('identitas perusahaan di Pengaturan', () => {
  it('menandai isian sementara, lalu menyimpan identitas baru untuk perusahaan aktif', async () => {
    getActiveCompany.mockResolvedValue(bmi);
    updateActiveCompany.mockImplementation(async (body) => ({ ...bmi, ...body }));
    const wrapper = await open();
    expect(wrapper.text()).toContain('Identitas BMI');
    expect(wrapper.text()).toContain('Masih ada isian sementara');
    await input(wrapper, 'Nama perusahaan').setValue('PT Contoh BMI');
    await input(wrapper, 'Kota').setValue('Semarang');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(updateActiveCompany).toHaveBeenCalledWith(expect.objectContaining({ nama: 'PT Contoh BMI', kota: 'Semarang', mapsUrl: null }));
    expect(useAuthStore().reloadProfile).toHaveBeenCalled();
  });

  it('galat per isian dari server tampil di bawah isiannya', async () => {
    getActiveCompany.mockResolvedValue({ ...bmi, nama: 'PT Contoh BMI', alamat: 'Jl Contoh', kota: 'Semarang', penandaTangan: 'A', jabatanPenandaTangan: 'B' });
    updateActiveCompany.mockRejectedValue(Object.assign(new Error('Periksa kembali isian Anda.'), { details: [{ field: 'nama', message: 'Isi nama perusahaan.' }] }));
    const wrapper = await open();
    expect(wrapper.text()).not.toContain('Masih ada isian sementara');
    await input(wrapper, 'Nama perusahaan').setValue('');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.text()).toContain('Isi nama perusahaan.');
  });

  it('format nomor per jenis menampilkan contoh nomor dan disimpan terpisah dari identitas', async () => {
    const formatNomor = {
      balasan: '09.{nomor}/BMI/HR/{bulan_romawi}/{tahun}', permohonan: '15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}', perpanjangan: '15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}',
      keterangan_pkl: '69.{nomor}/BMI/SKM/{bulan_romawi}/{tahun}', pengembalian: '15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}',
      pengembalian_pelanggaran: '15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}', pemberhentian: '15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}', sertifikat: '13.{nomor}/BMI/{bulan_romawi}/{tahun}',
    };
    getActiveCompany.mockResolvedValue({ ...bmi, formatNomor });
    updateNumberFormats.mockImplementation(async (body) => ({ ...bmi, formatNomor: body }));
    const wrapper = await open();
    const year = new Date().getFullYear();
    expect(wrapper.text()).toMatch(new RegExp(`Contoh: 09\\.001/BMI/HR/[IVX]+/${year}`));
    await input(wrapper, 'Sertifikat PKL').setValue('13.{nomor4}/BMI/{bulan_romawi}/{tahun}');
    expect(wrapper.text()).toMatch(new RegExp(`Contoh: 13\\.0001/BMI/[IVX]+/${year}`));
    await wrapper.findAll('form')[1].trigger('submit');
    await flushPromises();
    expect(updateNumberFormats).toHaveBeenCalledWith({ ...formatNomor, sertifikat: '13.{nomor4}/BMI/{bulan_romawi}/{tahun}' });
    expect(updateActiveCompany).not.toHaveBeenCalled();
  });
});
