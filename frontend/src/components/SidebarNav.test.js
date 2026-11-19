import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../stores/auth';
import { useSidebarStore } from '../stores/sidebar';
import { useTaskCountsStore } from '../stores/task-counts';
import SidebarNav from './SidebarNav.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'beranda', meta: {} }) }));

describe('SidebarNav', () => {
  it('setiap menu menandai perpindahannya berasal dari sidebar', () => {
    setActivePinia(createPinia());
    useAuthStore().user = { id: 1, role: 'hrd' };
    const targets = [];
    const RouterLink = { props: ['to'], setup(props) { targets.push(props.to); return () => null; } };
    mount(SidebarNav, { global: { stubs: { RouterLink, BrandLogo: true } } });
    expect(targets.length).toBeGreaterThan(5);
    expect(targets.every((to) => to.name && to.state?.fromMenu === true)).toBe(true);
  });

  const render = (props) => {
    setActivePinia(createPinia());
    useAuthStore().user = { id: 1, role: 'hrd' };
    return mount(SidebarNav, { props, global: { stubs: { RouterLink: true, SidebarRail: { template: '<div data-rail />' } } } });
  };

  it('di sidebar tetap, menekan logo menyusutkan dan melebarkan menu', async () => {
    const wrapper = render({ collapsible: true });
    expect(wrapper.find('[data-rail]').exists()).toBe(false);
    await wrapper.find('button[aria-label="Perkecil menu"]').trigger('click');
    expect(wrapper.find('[data-rail]').exists()).toBe(true);
    await wrapper.find('button[aria-label="Perbesar menu"]').trigger('click');
    expect(wrapper.find('[data-rail]').exists()).toBe(false);
  });

  it('di laci HP logo bukan tombol, dan menu selalu lengkap walau sidebar disusutkan', () => {
    const wrapper = render({});
    useSidebarStore().collapsed = true;
    expect(wrapper.find('button[aria-label="Perkecil menu"]').exists()).toBe(false);
    expect(wrapper.find('[data-rail]').exists()).toBe(false);
  });

  it('menu dengan tugas tertunda menampilkan angkanya, dan pembaca layar mendengar artinya', async () => {
    setActivePinia(createPinia());
    useAuthStore().user = { id: 1, role: 'divisi' };
    useTaskCountsStore().counts = { kebutuhan: 2, penilaian: 120 };
    const RouterLink = { props: ['to'], template: '<a :data-to="to.name"><slot /></a>' };
    const wrapper = mount(SidebarNav, { global: { stubs: { RouterLink, BrandLogo: true } } });
    const link = (name) => wrapper.find(`a[data-to="${name}"]`);
    expect(link('kebutuhan').text()).toContain('2 tugas menunggu');
    expect(link('penilaian').text()).toContain('99+');
    expect(link('perpanjangan').text()).toBe('Perpanjangan');
  });
});
