import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import ListItemsInput from './ListItemsInput.vue';

// Isian tugas dan yang dipelajari kebutuhan PKL (2026-11-12): nilainya tetap teks satu butir per baris.
const lastValue = (w) => w.emitted('update:modelValue')?.at(-1)?.[0];

describe('ListItemsInput', () => {
  let wrapper;
  afterEach(() => wrapper?.unmount());
  const open = (modelValue = '') => mount(ListItemsInput, { props: { id: 'f-tugas', noun: 'Tugas', modelValue }, attachTo: document.body });

  it('satu kotak per butir dari teks per baris; kotak pertama memakai id field', () => {
    wrapper = open('Merakit komponen\n\nMencatat hasil');
    const inputs = wrapper.findAll('input');
    expect(inputs.map((i) => i.element.value)).toEqual(['Merakit komponen', 'Mencatat hasil']);
    expect(inputs[0].attributes('id')).toBe('f-tugas');
    expect(inputs[1].attributes('aria-label')).toBe('Tugas 2');
  });

  it('Enter menambah kotak di bawahnya, kotak kosong tidak ikut tersimpan, dan butir bisa dihapus', async () => {
    wrapper = open('Merakit komponen');
    await wrapper.find('input').trigger('keydown', { key: 'Enter' });
    expect(wrapper.findAll('input')).toHaveLength(2);
    expect(lastValue(wrapper) ?? 'Merakit komponen').toBe('Merakit komponen');
    await wrapper.findAll('input')[1].setValue('  Mencatat hasil ');
    expect(lastValue(wrapper)).toBe('Merakit komponen\nMencatat hasil');
    await wrapper.find('button[aria-label="Hapus tugas 1"]').trigger('click');
    expect(lastValue(wrapper)).toBe('Mencatat hasil');
    expect(wrapper.text()).toContain('Tambah tugas');
  });
});
