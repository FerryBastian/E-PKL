import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { useAuthStore } from '../stores/auth';
import { useChatInboxStore } from '../stores/chat-inbox';
import { useTaskCountsStore } from '../stores/task-counts';
import SidebarRail from './SidebarRail.vue';

const route = reactive({ name: 'beranda', meta: {} });
vi.mock('vue-router', () => ({ useRoute: () => route }));

const RouterLink = { props: ['to'], template: '<a :data-to="to.name" :data-menu="to.state?.fromMenu"><slot /></a>' };
const mounted = [];
function open(role) {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, role };
  const wrapper = mount(SidebarRail, { attachTo: document.body, global: { stubs: { RouterLink } } });
  mounted.push(wrapper);
  return wrapper;
}
const group = (wrapper, name) => wrapper.findAll('button').find((b) => b.attributes('aria-label')?.startsWith(name));
const panel = (wrapper) => wrapper.find('[data-panel]');

describe('SidebarRail', () => {
  beforeEach(() => Object.assign(route, { name: 'beranda', meta: {} }));
  afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.useRealTimers();
  });

  it('HRD melihat menu tanpa grup sebagai ikon langsung dan satu ikon per grup, bukan semua halaman', () => {
    const wrapper = open('hrd');
    expect(wrapper.findAll('a').map((a) => a.attributes('data-to'))).toEqual(['beranda', 'monitoring']);
    expect(wrapper.findAll('button').map((b) => b.attributes('aria-label'))).toEqual(['Rekrutmen', 'Peserta', 'Mitra sekolah', 'Pengaturan']);
  });

  it('instansi tanpa grup melihat semua menunya sebagai ikon langsung', () => {
    const wrapper = open('pemohon');
    expect(wrapper.findAll('button')).toHaveLength(0);
    expect(wrapper.findAll('a').map((a) => a.attributes('aria-label'))).toContain('Chat HRD');
  });

  it('menekan ikon grup membuka panel berisi judul dan halamannya', async () => {
    const wrapper = open('hrd');
    expect(panel(wrapper).exists()).toBe(false);
    await group(wrapper, 'Rekrutmen').trigger('click');
    expect(panel(wrapper).text()).toContain('Rekrutmen');
    expect(panel(wrapper).findAll('a').map((a) => a.attributes('data-to'))).toEqual(['kebutuhan', 'seleksi', 'seleksi-mandiri']);
    expect(group(wrapper, 'Rekrutmen').attributes('aria-expanded')).toBe('true');
  });

  it('tautan di panel tetap bertanda dari sidebar untuk tombol Kembali', async () => {
    const wrapper = open('hrd');
    await group(wrapper, 'Rekrutmen').trigger('click');
    expect(panel(wrapper).find('a').attributes('data-menu')).toBe('true');
  });

  it('kursor membuka panel, dan pergi dari panel menutupnya', async () => {
    vi.useFakeTimers();
    const wrapper = open('hrd');
    await group(wrapper, 'Peserta').trigger('mouseenter');
    await vi.runAllTimersAsync();
    expect(panel(wrapper).exists()).toBe(true);
    await group(wrapper, 'Peserta').trigger('mouseleave');
    await panel(wrapper).trigger('mouseenter');
    await vi.runAllTimersAsync();
    expect(panel(wrapper).exists()).toBe(true);
    await panel(wrapper).trigger('mouseleave');
    await vi.runAllTimersAsync();
    expect(panel(wrapper).exists()).toBe(false);
  });

  it('panel yang ditekan tetap terbuka saat kursor pergi', async () => {
    vi.useFakeTimers();
    const wrapper = open('hrd');
    await group(wrapper, 'Peserta').trigger('click');
    await group(wrapper, 'Peserta').trigger('mouseleave');
    await vi.runAllTimersAsync();
    expect(panel(wrapper).exists()).toBe(true);
  });

  it('Escape menutup panel dan mengembalikan fokus ke ikon grup', async () => {
    const wrapper = open('hrd');
    const button = group(wrapper, 'Peserta');
    await button.trigger('click');
    await panel(wrapper).trigger('keydown', { key: 'Escape' });
    expect(panel(wrapper).exists()).toBe(false);
    expect(document.activeElement).toBe(button.element);
  });

  it('pindah halaman menutup panel', async () => {
    const wrapper = open('hrd');
    await group(wrapper, 'Peserta').trigger('click');
    route.name = 'peserta';
    await wrapper.vm.$nextTick();
    expect(panel(wrapper).exists()).toBe(false);
  });

  it('grup halaman yang sedang dibuka ditandai, termasuk dari halaman detailnya', () => {
    Object.assign(route, { name: 'seleksi-pelamar-detail', meta: { menu: 'seleksi' } });
    const wrapper = open('hrd');
    expect(group(wrapper, 'Rekrutmen').attributes('data-active')).toBe('true');
    expect(group(wrapper, 'Peserta').attributes('data-active')).toBeUndefined();
  });

  it('jumlah chat belum dibaca tampil di grupnya, dan grup lain tanpa angka', async () => {
    const wrapper = open('hrd');
    useChatInboxStore().count = 3;
    await wrapper.vm.$nextTick();
    expect(group(wrapper, 'Mitra sekolah').text()).toContain('3');
    expect(group(wrapper, 'Mitra sekolah').attributes('aria-label')).toBe('Mitra sekolah, 3 chat belum dibaca');
    expect(group(wrapper, 'Rekrutmen').text()).toBe('');
  });

  it('tugas tertunda dijumlah per grup bersama chat, dan menu langsung mendapat angkanya sendiri', async () => {
    const wrapper = open('hrd');
    useChatInboxStore().count = 2;
    useTaskCountsStore().counts = { kebutuhan: 3, seleksi: 1, sekolah: 1, beranda: 0 };
    await wrapper.vm.$nextTick();
    expect(group(wrapper, 'Rekrutmen').text()).toBe('4');
    expect(group(wrapper, 'Rekrutmen').attributes('aria-label')).toBe('Rekrutmen, 4 tugas menunggu');
    expect(group(wrapper, 'Mitra sekolah').attributes('aria-label')).toBe('Mitra sekolah, 2 chat belum dibaca, 1 tugas menunggu');
    expect(group(wrapper, 'Peserta').text()).toBe('');
  });
});
