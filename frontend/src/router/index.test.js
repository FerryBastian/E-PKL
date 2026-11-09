import { describe, expect, it } from 'vitest';
import router from './index';

describe('portal per perusahaan (docs/multi-perusahaan.md)', () => {
  it('/ memilih perusahaan; beranda, lowongan, dan detailnya di bawah /dtech dan /bmi', () => {
    expect(router.resolve('/').name).toBe('beranda-publik');
    expect(router.resolve('/bmi')).toMatchObject({ name: 'beranda-perusahaan', params: { perusahaan: 'bmi' } });
    const list = router.resolve('/dtech/lowongan');
    expect(list).toMatchObject({ name: 'kuota', params: { perusahaan: 'dtech' } });
    expect(list.meta.layout).toBe('public-home');
    expect(list.meta.roles).toBeUndefined();
    expect(router.resolve('/bmi/lowongan/7')).toMatchObject({ name: 'lowongan-detail', params: { perusahaan: 'bmi', id: '7' } });
  });

  it('alamat lain tidak tertangkap sebagai nama perusahaan', () => {
    expect(router.resolve('/masuk').name).toBe('masuk');
    expect(router.resolve('/beranda').name).toBe('beranda');
    expect(router.resolve('/perusahaan-lain').name).not.toBe('beranda-perusahaan');
  });

  it('alamat lama tetap hidup: detail lowongan mencari perusahaannya, daftar lowongan ke pilihan perusahaan', () => {
    expect(router.resolve('/lowongan/7').name).toBe('lowongan-detail-lama');
    for (const path of ['/lowongan', '/kuota?jurusan=3']) {
      const old = router.resolve(path);
      expect(old.matched[0].redirect).toEqual({ name: 'beranda-publik' });
    }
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
