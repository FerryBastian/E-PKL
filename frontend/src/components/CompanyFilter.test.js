import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CompanyFilter from './CompanyFilter.vue';

const companies = [{ kode: 'dtech', nama: 'PT DTech Inovasi Indonesia', count: 5 }, { kode: 'bmi', nama: 'PT Bakti Maju Inovasi', count: 0 }];

describe('pilihan perusahaan di atas daftar lowongan', () => {
  it('menandai pilihan aktif, dan semua tombol perusahaan bergaya sama tanpa warna perusahaan', () => {
    const wrapper = mount(CompanyFilter, { props: { companies, total: 5, modelValue: 'bmi' } });
    const buttons = wrapper.findAll('button');
    expect(buttons.map((b) => b.text())).toEqual(['Semua 5 program PKL', 'PT DTech Inovasi Indonesia 5 program PKL', 'PT Bakti Maju Inovasi 0 program PKL']);
    expect(buttons.map((b) => b.attributes('aria-pressed'))).toEqual(['false', 'false', 'true']);
    expect(wrapper.findAll('[data-perusahaan]')).toHaveLength(0);
    expect(wrapper.find('[role="group"]').attributes('aria-labelledby')).toBe(wrapper.find('p').attributes('id'));
  });

  it('memilih perusahaan lain mengirim kodenya; memilih yang sudah aktif tidak mengirim apa pun', async () => {
    const wrapper = mount(CompanyFilter, { props: { companies, total: 5, modelValue: '' } });
    await wrapper.findAll('button')[0].trigger('click');
    await wrapper.findAll('button')[1].trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([['dtech']]);
  });
});
