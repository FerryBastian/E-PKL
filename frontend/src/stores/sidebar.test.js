import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSidebarStore } from './sidebar';

describe('useSidebarStore', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });
  afterEach(() => vi.restoreAllMocks());

  it('terbuka lebar sebagai bawaan', () => {
    expect(useSidebarStore().collapsed).toBe(false);
  });

  it('pilihan diingat saat halaman dimuat ulang', () => {
    useSidebarStore().toggle();
    setActivePinia(createPinia());
    expect(useSidebarStore().collapsed).toBe(true);
  });

  it('tetap berfungsi bila penyimpanan browser tidak tersedia', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('diblokir'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('diblokir'); });
    const sidebar = useSidebarStore();
    expect(sidebar.collapsed).toBe(false);
    sidebar.toggle();
    expect(sidebar.collapsed).toBe(true);
  });
});
