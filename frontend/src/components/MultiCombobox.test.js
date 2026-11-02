import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MultiCombobox from './MultiCombobox.vue';

const options = [{ id: 1, name: 'Teknik Mesin' }, { id: 2, name: 'Teknik Elektro' }, { id: 3, name: 'Akuntansi' }];

function setup(modelValue = []) {
  const wrapper = mount(MultiCombobox, {
    props: { id: 'jurusan', options, noun: 'jurusan', modelValue, 'onUpdate:modelValue': (value) => wrapper.setProps({ modelValue: value }) },
  });
  return wrapper;
}
const optionTexts = (wrapper) => wrapper.findAll('[role=option]').map((o) => o.text());

describe('MultiCombobox', () => {
  it('menyaring daftar dan tidak menawarkan nilai yang sudah dipilih', async () => {
    const wrapper = setup([{ id: 1, name: 'Teknik Mesin' }]);
    const input = wrapper.find('input');
    await input.setValue('tek');
    expect(optionTexts(wrapper)).toEqual(['Teknik Elektro', 'Tambah tek sebagai jurusan baru']);
  });

  it('Enter memilih nilai yang sama persis tanpa membuat nilai baru', async () => {
    const wrapper = setup();
    const input = wrapper.find('input');
    await input.trigger('focus');
    await input.setValue('  akuntansi ');
    await input.trigger('keydown', { key: 'Enter' });
    expect(wrapper.props('modelValue')).toEqual([{ id: 3, name: 'Akuntansi' }]);
  });

  it('nama yang belum ada ditambahkan sebagai nilai baru, dan Backspace di isian kosong menghapus chip terakhir', async () => {
    const wrapper = setup([{ id: 2, name: 'Teknik Elektro' }]);
    const input = wrapper.find('input');
    await input.trigger('focus');
    await input.setValue('Desain  Grafis');
    await input.trigger('keydown', { key: 'Enter' });
    expect(wrapper.props('modelValue')).toEqual([{ id: 2, name: 'Teknik Elektro' }, { id: null, name: 'Desain Grafis' }]);
    expect(wrapper.text()).toContain('(baru)');

    await input.trigger('keydown', { key: 'Backspace' });
    expect(wrapper.props('modelValue')).toEqual([{ id: 2, name: 'Teknik Elektro' }]);
  });
});
