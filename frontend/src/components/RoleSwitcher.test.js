import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { switchAccount, switchTargets } from '../api/auth';
import { useAuthStore } from '../stores/auth';
import RoleSwitcher from './RoleSwitcher.vue';

vi.mock('../api/auth');

const stub = { template: '<div />' };
const actor = { id: 1, name: 'Superadmin Demo' };
const superadmin = { id: 1, name: 'Superadmin Demo', role: 'admin', roleSwitch: { actor } };
const targets = [
  { id: 2, name: 'Akun HRD Contoh', role: 'hrd' },
  { id: 3, name: 'Akun Divisi Contoh', role: 'divisi' },
  { id: 4, name: 'Akun Sekolah Contoh', role: 'pemohon' },
  { id: 5, name: 'Mahasiswa Contoh', role: 'mahasiswa' },
];
const sessionOf = (target) => ({ accessToken: 'token', user: { ...target, roleSwitch: { actor } } });

async function setup() {
  setActivePinia(createPinia());
  useAuthStore().user = superadmin;
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['beranda', 'pengajuan-saya', 'lamaran-saya'].map((name) => ({ path: `/${name}`, name, component: stub })),
  });
  await router.push('/beranda');
  await router.isReady();
  const wrapper = mount(RoleSwitcher, { global: { plugins: [router] } });
  return { router, wrapper };
}

async function switchTo(wrapper, name) {
  await wrapper.find('button[aria-label="Ganti akun"]').trigger('click');
  await flushPromises();
  const item = wrapper.findAll('button').find((b) => b.text().includes(name));
  await item.trigger('click');
  await flushPromises();
}

beforeEach(() => {
  vi.resetAllMocks();
  switchTargets.mockResolvedValue(targets);
  switchAccount.mockImplementation(async (id) => sessionOf(targets.find((t) => t.id === id)));
});

describe('Ganti akun', () => {
  it('ke akun instansi saat di Beranda berpindah ke Pengajuan PKL, bukan tetap di Beranda admin', async () => {
    const { router, wrapper } = await setup();
    await switchTo(wrapper, 'Akun Sekolah Contoh');
    expect(useAuthStore().user.role).toBe('pemohon');
    expect(router.currentRoute.value.name).toBe('pengajuan-saya');
  });

  it('ke akun mahasiswa berpindah ke Lamaran saya', async () => {
    const { router, wrapper } = await setup();
    await switchTo(wrapper, 'Mahasiswa Contoh');
    expect(router.currentRoute.value.name).toBe('lamaran-saya');
  });

  it('ke akun HRD atau Divisi tetap di Beranda', async () => {
    const { router, wrapper } = await setup();
    await switchTo(wrapper, 'Akun Divisi Contoh');
    expect(useAuthStore().user.role).toBe('divisi');
    expect(router.currentRoute.value.name).toBe('beranda');
  });
});
