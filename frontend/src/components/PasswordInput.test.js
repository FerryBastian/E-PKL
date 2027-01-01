import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PasswordInput from './PasswordInput.vue';

const render = () => mount(PasswordInput, { props: { id: 'sandi', autocomplete: 'current-password', modelValue: 'rahasia' } });

describe('PasswordInput', () => {
  it('tersembunyi lebih dulu dan menyimpan pengisian otomatis browser', () => {
    const input = render().find('input');
    expect(input.attributes('type')).toBe('password');
    expect(input.attributes('autocomplete')).toBe('current-password');
  });

  it('tombol mata tampil di semua lebar layar, tanpa ikon ganda bawaan Edge', () => {
    const wrapper = render();
    expect(wrapper.find('button').classes().join(' ')).not.toMatch(/hidden/);
    expect(wrapper.find('input').classes()).toContain('pr-11');
    expect(wrapper.find('input').classes()).toContain('[&::-ms-reveal]:hidden');
  });

  it('tombol menampilkan dan menyembunyikan isinya tanpa mengirim formulir', async () => {
    const wrapper = render();
    const button = wrapper.find('button');
    expect(button.attributes('type')).toBe('button');
    expect(button.attributes('aria-label')).toBe('Tampilkan kata sandi');
    await button.trigger('click');
    expect(wrapper.find('input').attributes('type')).toBe('text');
    expect(button.attributes('aria-label')).toBe('Sembunyikan kata sandi');
    await button.trigger('click');
    expect(wrapper.find('input').attributes('type')).toBe('password');
  });
});
