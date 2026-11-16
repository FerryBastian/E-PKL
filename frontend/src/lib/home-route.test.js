import { describe, expect, it } from 'vitest';
import { homeRouteName } from './home-route';

describe('homeRouteName', () => {
  it('akun instansi dan mahasiswa tidak punya antrean kerja, berandanya daftar pengajuan atau lamarannya', () => {
    expect(homeRouteName('pemohon')).toBe('pengajuan-saya');
    expect(homeRouteName('mahasiswa')).toBe('lamaran-saya');
  });

  it('admin, HRD, dan Divisi memakai beranda antrean', () => {
    expect(homeRouteName('admin')).toBe('beranda');
    expect(homeRouteName('hrd')).toBe('beranda');
    expect(homeRouteName('divisi')).toBe('beranda');
  });

  it('peran yang tidak dikenal atau kosong jatuh ke beranda', () => {
    expect(homeRouteName(undefined)).toBe('beranda');
    expect(homeRouteName('lain')).toBe('beranda');
  });
});
