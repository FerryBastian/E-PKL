import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import { DURATION_MS, MAX_STEP, STEP_MS, usePageEntrance } from './page-entrance';

const calls = [];
const names = () => calls.map((c) => c.name);
let wrapper;

function mountPage() {
  const page = ref('a');
  const rows = ref(0);
  wrapper = mount({
    setup() {
      const main = ref(null);
      usePageEntrance(main, page);
      return { main, page, rows };
    },
    template: `<main ref="main"><h1 id="judul">Judul</h1><div class="flex flex-col"><section id="alat">Alat <span v-if="rows" id="angka">{{ rows }}</span></section>
      <section id="daftar" class="border"><table v-if="rows"><tbody><tr v-for="n in rows" :id="'baris' + n" :key="n"><td>x</td></tr></tbody></table></section>
      <dialog id="modal"><p>Modal</p></dialog></div></main>`,
  }, { attachTo: document.body });
  return { page, rows };
}
// MutationObserver melapor lewat microtask setelah DOM berubah.
const settle = async () => { await nextTick(); await Promise.resolve(); };

beforeEach(() => {
  calls.length = 0;
  Element.prototype.animate = function animate(frames, options) { calls.push({ name: this.id, frames, options }); };
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 50, height: 50 });
});
afterEach(() => {
  wrapper?.unmount();
  delete Element.prototype.animate;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('gerak masuk halaman', () => {
  it('judul dan blok isi masuk berurutan, dialog tidak ikut', () => {
    mountPage();
    expect(names()).toEqual(['judul', 'alat', 'daftar']);
    expect(calls.map((c) => c.options.delay)).toEqual([0, STEP_MS, 2 * STEP_MS]);
  });

  it('baris yang datang dari server menyusul bertahap, dan jedanya dibatasi', async () => {
    const { rows } = mountPage();
    calls.length = 0;
    rows.value = 12;
    await settle();
    expect(names()).toHaveLength(12);
    expect(names()).not.toContain('angka');
    expect(Math.max(...calls.map((c) => c.options.delay)) + DURATION_MS).toBe(MAX_STEP * STEP_MS + DURATION_MS);
  });

  it('isi yang muncul setelah pengguna bertindak tidak dianimasikan', async () => {
    const { rows } = mountPage();
    calls.length = 0;
    window.dispatchEvent(new Event('pointerdown'));
    rows.value = 3;
    await settle();
    expect(calls).toHaveLength(0);
  });

  it('diputar lagi saat pindah halaman', async () => {
    const { page } = mountPage();
    calls.length = 0;
    page.value = 'b';
    await settle();
    expect(names()).toEqual(['judul', 'alat', 'daftar']);
  });

  it('tidak ada gerak bila pengguna meminta gerak dikurangi', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    mountPage();
    expect(calls).toHaveLength(0);
  });
});
