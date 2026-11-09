import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listPublicCompanies } from '../../api/public';
import CompanyPickerView from './CompanyPickerView.vue';

vi.mock('../../api/public', () => ({ listPublicCompanies: vi.fn(), getCompany: vi.fn(), setPublicCompany: vi.fn() }));

const RouterLink = { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' };
const open = async () => {
  const wrapper = mount(CompanyPickerView, { global: { stubs: { RouterLink } } });
  await flushPromises();
  return wrapper;
};

beforeEach(() => {
  vi.clearAllMocks();
  setActivePinia(createPinia());
});

describe('halaman pilih perusahaan (docs/multi-perusahaan.md)', () => {
  it('satu panel per perusahaan dengan warnanya sendiri, jumlah lowongan, dan tautan ke portalnya', async () => {
    listPublicCompanies.mockResolvedValue([
      { kode: 'dtech', nama: 'PT DTech Inovasi Indonesia', namaSingkat: 'DTECH', kota: 'Salatiga', lowonganDibuka: 5 },
      { kode: 'bmi', nama: 'PT BMI', namaSingkat: 'BMI', kota: 'Semarang', lowonganDibuka: 0 },
    ]);
    const wrapper = await open();
    const panels = wrapper.findAll('li[data-perusahaan]');
    expect(panels.map((p) => p.attributes('data-perusahaan'))).toEqual(['dtech', 'bmi']);
    expect(panels[0].text()).toContain('5 lowongan dibuka');
    expect(panels[1].text()).toContain('Belum ada lowongan dibuka');
    const link = JSON.parse(panels[1].find('a').attributes('data-to'));
    expect(link).toEqual({ name: 'beranda-perusahaan', params: { perusahaan: 'bmi' } });
    expect(panels[1].find('a').text()).toBe('Lihat lowongan BMI');
  });

  it('gagal dimuat menampilkan pesan dan tombol Coba lagi', async () => {
    listPublicCompanies.mockRejectedValueOnce(new Error('jaringan'));
    const wrapper = await open();
    expect(wrapper.text()).toContain('Daftar perusahaan tidak dapat dimuat.');
    listPublicCompanies.mockResolvedValueOnce([{ kode: 'dtech', nama: 'PT DTech Inovasi Indonesia', namaSingkat: 'DTECH', lowonganDibuka: 1 }]);
    await wrapper.findAll('button').find((b) => b.text() === 'Coba lagi').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('li[data-perusahaan]')).toHaveLength(1);
  });
});
