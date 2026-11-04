import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import SelectionBar from './SelectionBar.vue';

describe('SelectionBar', () => {
  it('tidak tampil tanpa pilihan', () => {
    expect(mount(SelectionBar, { props: { count: 0, noun: 'pelamar' } }).find('[role=region]').exists()).toBe(false);
  });

  it('menyebut jumlah pilihan dan memuat aksinya', () => {
    const wrapper = mount(SelectionBar, { props: { count: 3, noun: 'pelamar' }, slots: { default: '<button>Tolak 3</button>' } });
    expect(wrapper.text()).toContain('3 pelamar dipilih');
    expect(wrapper.text()).toContain('Tolak 3');
  });

  it('Batal pilih memberi tahu induknya', async () => {
    const wrapper = mount(SelectionBar, { props: { count: 1, noun: 'pelamar' } });
    await wrapper.findAll('button').find((b) => b.text() === 'Batal pilih').trigger('click');
    expect(wrapper.emitted('clear')).toHaveLength(1);
  });
});
