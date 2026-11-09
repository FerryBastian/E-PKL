import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CompanyFilter from './CompanyFilter.vue';

const companies = [{ kode: 'dtech', namaSingkat: 'DTECH', count: 5 }, { kode: 'bmi', namaSingkat: 'BMI', count: 0 }];

describe('pilihan perusahaan di atas daftar lowongan', () => {
  it('menandai pilihan aktif dan memberi warna perusahaan hanya pada tombolnya sendiri', () => {
    const wrapper = mount(CompanyFilter, { props: { companies, total: 5, modelValue: 'bmi' } });
    const buttons = wrapper.findAll('button');
    expect(buttons.map((b) => b.text())).toEqual(['Semua5 lowongan', 'DTECH5 lowongan', 'BMIBelum ada lowongan']);
    expect(buttons.map((b) => b.attributes('aria-pressed'))).toEqual(['false', 'false', 'true']);
    expect(buttons.map((b) => b.attributes('data-perusahaan'))).toEqual([undefined, 'dtech', 'bmi']);
    expect(wrapper.find('[role="group"]').attributes('aria-labelledby')).toBe(wrapper.find('p').attributes('id'));
  });

  it('memilih perusahaan lain mengirim kodenya; memilih yang sudah aktif tidak mengirim apa pun', async () => {
    const wrapper = mount(CompanyFilter, { props: { companies, total: 5, modelValue: '' } });
    await wrapper.findAll('button')[0].trigger('click');
    await wrapper.findAll('button')[1].trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([['dtech']]);
  });
});
