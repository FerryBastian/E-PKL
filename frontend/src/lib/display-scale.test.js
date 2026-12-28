import { afterEach, describe, expect, it } from 'vitest';
import { applyDisplayScale } from './display-scale';

const scale = () => document.documentElement.dataset.skala;
afterEach(() => applyDisplayScale());

describe('skala tampilan', () => {
  it.each(['admin', 'hrd', 'divisi'])('ringkas untuk %s di aplikasi', (role) => {
    applyDisplayScale('app', role);
    expect(scale()).toBe('ringkas');
  });

  it.each(['pemohon', 'mahasiswa', undefined])('normal untuk %s', (role) => {
    applyDisplayScale('app', role);
    expect(scale()).toBeUndefined();
  });

  it.each(['public', 'public-home', 'auth', undefined])('kembali normal saat pindah ke layout %s', (layout) => {
    applyDisplayScale('app', 'admin');
    applyDisplayScale(layout, 'admin');
    expect(scale()).toBeUndefined();
  });
});
