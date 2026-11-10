import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import FilterCombobox from './FilterCombobox.vue';

const options = [
  { value: '1', label: 'SMK Negeri 1 Salatiga', hint: 'Salatiga' },
  { value: '2', label: 'SMK Muhammadiyah Muntilan', hint: 'Magelang' },
  { value: '3', label: 'Politeknik Negeri Padang' },
];
const mountBox = (modelValue = '') => mount(FilterCombobox, {
  props: { id: 'sekolah', options, noun: 'sekolah', modelValue, 'onUpdate:modelValue': () => {} },
  attachTo: document.body,
});
const optionTexts = (wrapper) => wrapper.findAll('[role="option"]').map((o) => o.text());

describe('pilihan filter yang bisa dicari', () => {
  it('fokus membuka daftar dengan pilihan Semua di atas; ketikan menyaring nama dan keterangan', async () => {
    const wrapper = mountBox();
    const input = wrapper.find('input');
    expect(input.attributes('placeholder')).toBe('Semua sekolah');
    await input.trigger('focus');
    expect(input.attributes('aria-expanded')).toBe('true');
    expect(optionTexts(wrapper)[0]).toBe('Semua sekolah');
    await input.setValue('magelang');
    expect(optionTexts(wrapper)).toEqual(['SMK Muhammadiyah MuntilanMagelang']);
    await input.setValue('tidak ada');
    expect(wrapper.text()).toContain('Tidak ada sekolah yang cocok dengan "tidak ada".');
  });

  it('Enter memilih hasil pertama, Escape membatalkan ketikan, tombol hapus kembali ke semua', async () => {
    const wrapper = mountBox();
    const input = wrapper.find('input');
    await input.trigger('focus');
    await input.setValue('padang');
    await input.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('update:modelValue')).toEqual([['3']]);

    await wrapper.setProps({ modelValue: '3' });
    expect(input.element.value).toBe('Politeknik Negeri Padang');
    await input.trigger('focus');
    await input.setValue('smk');
    await input.trigger('keydown', { key: 'Escape' });
    expect(input.element.value).toBe('Politeknik Negeri Padang');
    expect(input.attributes('aria-expanded')).toBe('false');

    await wrapper.find('button[aria-label="Hapus pilihan sekolah"]').trigger('click');
    expect(wrapper.emitted('update:modelValue').at(-1)).toEqual(['']);
    wrapper.unmount();
  });

  it('saat sudah ada pilihan, fokus memilih seluruh teks supaya ketikan baru menggantikannya', async () => {
    const wrapper = mountBox('3');
    const input = wrapper.find('input');
    await input.trigger('focus');
    expect([input.element.selectionStart, input.element.selectionEnd]).toEqual([0, 'Politeknik Negeri Padang'.length]);
    wrapper.unmount();
  });

  it('panah bawah menyorot pilihan lewat aria-activedescendant', async () => {
    const wrapper = mountBox();
    const input = wrapper.find('input');
    await input.trigger('keydown', { key: 'ArrowDown' });
    await input.trigger('keydown', { key: 'ArrowDown' });
    expect(input.attributes('aria-activedescendant')).toBe('sekolah-daftar-1');
    expect(wrapper.find('#sekolah-daftar-1').text()).toContain('SMK Negeri 1 Salatiga');
    wrapper.unmount();
  });
});
