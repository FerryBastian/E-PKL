import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { h, nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import App from './App.vue';
import { useAuthStore } from './stores/auth';

// Halaman yang menghitung berapa kali dibuat, untuk memastikan halaman dibuat ulang saat akunnya berganti.
let created = 0;
const Page = { setup() { created += 1; return () => h('p', 'isi halaman'); } };
const passthrough = { template: '<div><slot /></div>' };

async function setup() {
  created = 0;
  setActivePinia(createPinia());
  const auth = useAuthStore();
  auth.user = { id: 1, name: 'Superadmin Demo', role: 'admin' };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/beranda', name: 'beranda', component: Page, meta: { layout: 'app' } }],
  });
  await router.push('/beranda');
  await router.isReady();
  const wrapper = mount(App, {
    global: { plugins: [router], stubs: { AppLayout: passthrough, FilePreviewDialog: true, ToastRegion: true } },
  });
  await flushPromises();
  return { auth, wrapper };
}

describe('halaman aplikasi saat akun berganti', () => {
  it('dibuat ulang bila akunnya lain, supaya tidak membawa tampilan dan data akun sebelumnya', async () => {
    const { auth } = await setup();
    expect(created).toBe(1);
    auth.user = { id: 4, name: 'Akun Sekolah Contoh', role: 'pemohon' };
    await nextTick();
    await flushPromises();
    expect(created).toBe(2);
  });

  it('tidak dibuat ulang saat profil akun yang sama dimuat ulang', async () => {
    const { auth } = await setup();
    auth.user = { id: 1, name: 'Superadmin Demo', role: 'admin', school: null };
    await nextTick();
    await flushPromises();
    expect(created).toBe(1);
  });
});
