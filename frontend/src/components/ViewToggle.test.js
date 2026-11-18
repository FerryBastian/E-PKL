import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ViewToggle from './ViewToggle.vue';

const options = [{ value: '', label: 'Per instansi' }, { value: 'semua', label: 'Semua calon peserta PKL', short: 'Semua' }];

describe('ViewToggle', () => {
  it('label pendek hanya di HP; nama yang dibacakan tetap label lengkap', () => {
    const wrapper = mount(ViewToggle, { props: { options, modelValue: 'semua' } });
    const [instansi, semua] = wrapper.findAll('button');
    expect(instansi.text()).toBe('Per instansi');
    expect(instansi.attributes('aria-label')).toBeUndefined();
    expect(semua.attributes('aria-label')).toBe('Semua calon peserta PKL');
    expect(semua.attributes('aria-pressed')).toBe('true');
    expect(semua.find('.md\\:hidden').text()).toBe('Semua');
    expect(semua.find('.max-md\\:hidden').text()).toBe('Semua calon peserta PKL');
  });

  it('memilih tampilan mengubah nilai', async () => {
    const wrapper = mount(ViewToggle, { props: { options, modelValue: '' } });
    await wrapper.findAll('button')[1].trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([['semua']]);
  });
});
