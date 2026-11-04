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
