import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Modul dimuat ulang di tiap test, karena observer-nya dibuat sekali per modul.
async function loadDirective() {
  vi.resetModules();
  return (await import('./reveal')).vReveal;
}

describe('animasi muncul saat digulir (v-reveal)', () => {
  let observed;
  let callback;

  beforeEach(() => {
    observed = [];
    window.IntersectionObserver = class {
      constructor(cb, options) { callback = cb; this.options = options; }
      observe(el) { observed.push(el); }
      unobserve(el) { observed = observed.filter((e) => e !== el); }
    };
    window.matchMedia = () => ({ matches: false });
  });

  afterEach(() => {
    delete window.IntersectionObserver;
    delete window.matchMedia;
  });

  it('menyembunyikan elemen sampai terlihat, lalu menampilkannya sekali dengan jeda bertingkat', async () => {
    const vReveal = await loadDirective();
    const el = document.createElement('div');
    vReveal.mounted(el, { value: 2 });
    expect(el.classList.contains('reveal')).toBe(true);
    expect(el.style.transitionDelay).toBe('0.16s');
    expect(observed).toEqual([el]);

    callback([{ target: el, isIntersecting: true }]);
    expect(el.classList.contains('reveal-in')).toBe(true);
    expect(observed).toEqual([]);
  });

  it('tidak menyembunyikan apa pun bila pengguna meminta gerak dikurangi', async () => {
    window.matchMedia = () => ({ matches: true });
    const vReveal = await loadDirective();
    const el = document.createElement('div');
    vReveal.mounted(el, { value: 1 });
    expect(el.className).toBe('');
    expect(observed).toEqual([]);
  });

  it('tidak menyembunyikan apa pun di browser tanpa IntersectionObserver', async () => {
    delete window.IntersectionObserver;
    const vReveal = await loadDirective();
    const el = document.createElement('div');
    vReveal.mounted(el, { value: 1 });
    expect(el.className).toBe('');
  });
});
