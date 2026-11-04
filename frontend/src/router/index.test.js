import { describe, expect, it } from 'vitest';
import router from './index';

describe('halaman daftar lowongan', () => {
  it('/lowongan terbuka tanpa login dan memakai kerangka situs publik', () => {
    const route = router.resolve('/lowongan');
    expect(route.name).toBe('kuota');
    expect(route.meta.layout).toBe('public-home');
    expect(route.meta.roles).toBeUndefined();
  });

  it('/lowongan/:id tetap membuka detail, bukan daftar', () => {
    expect(router.resolve('/lowongan/7').name).toBe('lowongan-detail');
  });

  it('tautan lama /kuota dialihkan beserta filternya', () => {
    const old = router.resolve('/kuota?jurusan=3&cari=mesin');
    const target = old.matched[0].redirect(old);
    expect(router.resolve(target).fullPath).toBe('/lowongan?jurusan=3&cari=mesin');
  });
});

describe('lowongan untuk instansi yang sudah masuk', () => {
  it('menjadi tab di dalam Pengajuan PKL, bukan menu tersendiri', () => {
    const route = router.resolve('/cari-lowongan');
    expect(route.name).toBe('lowongan-siswa');
    expect(route.meta.title).toBe('Pengajuan PKL');
    expect(route.meta.menu).toBe('pengajuan-saya');
  });

  it('detail lowongan menandai menu Pengajuan PKL', () => {
    expect(router.resolve('/cari-lowongan/7').meta.menu).toBe('pengajuan-saya');
  });
});

describe('rekap absensi', () => {
  it('hanya untuk staf; instansi memakai Monitoring siswa', () => {
    expect(router.resolve('/absensi').meta.roles).toEqual(['admin', 'hrd', 'divisi']);
    expect(router.resolve('/absensi/7').meta.roles).toEqual(['admin', 'hrd', 'divisi']);
  });
});
