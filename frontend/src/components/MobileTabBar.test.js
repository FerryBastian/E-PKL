import { mount, RouterLinkStub } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import MobileTabBar from './MobileTabBar.vue';

const icon = { elem: 'svg', attrs: { viewBox: '0 0 20 20' }, content: [] };
const render = (items) => mount(MobileTabBar, { props: { items, label: 'Menu utama HP' }, global: { stubs: { RouterLink: RouterLinkStub } } });

describe('MobileTabBar', () => {
  it('menandai tab aktif untuk pembaca layar', () => {
    const wrapper = render([
      { key: 'a', label: 'Beranda', icon, to: { name: 'beranda' }, active: true },
      { key: 'b', label: 'Seleksi', icon, to: { name: 'seleksi' } },
    ]);
    const links = wrapper.findAll('a');
    expect(links[0].attributes('aria-current')).toBe('page');
    expect(links[1].attributes('aria-current')).toBeUndefined();
  });

  it('item tanpa tujuan menjadi tombol yang menjalankan aksinya', async () => {
    const onPress = vi.fn();
    const wrapper = render([{ key: 'menu', label: 'Menu', icon, onPress }]);
    await wrapper.find('button').trigger('click');
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('tautan juga menjalankan aksinya, misalnya kembali ke puncak halaman', async () => {
    const onPress = vi.fn();
    const wrapper = render([{ key: 'a', label: 'Beranda', icon, to: { name: 'beranda' }, onPress }]);
    await wrapper.find('a').trigger('click');
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('lencana dibatasi 99+ dan menyebut artinya untuk pembaca layar', () => {
    const wrapper = render([{ key: 'c', label: 'Pesan', icon, to: { name: 'x' }, badge: 120, badgeLabel: 'chat belum dibaca' }]);
    expect(wrapper.text()).toContain('99+');
    expect(wrapper.text()).toContain('chat belum dibaca');
  });

  it('jumlah kolom mengikuti jumlah tab', () => {
    const wrapper = render([
      { key: 'a', label: 'A', icon, to: { name: 'a' } },
      { key: 'b', label: 'B', icon, to: { name: 'b' } },
      { key: 'c', label: 'C', icon, to: { name: 'c' } },
    ]);
    expect(wrapper.find('ul').attributes('style')).toContain('repeat(3');
  });
});
