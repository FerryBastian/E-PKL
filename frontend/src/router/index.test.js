import { describe, expect, it } from 'vitest';
import router from './index';

describe('portal publik satu untuk semua perusahaan (docs/multi-perusahaan.md)', () => {
  it('/ beranda gabungan; daftar dan detail lowongan tanpa kode perusahaan', () => {
    expect(router.resolve('/').name).toBe('beranda-publik');
    const list = router.resolve('/lowongan');
    expect(list.name).toBe('kuota');
    expect(list.meta.layout).toBe('public-home');
    expect(list.meta.roles).toBeUndefined();
    expect(router.resolve('/lowongan/7')).toMatchObject({ name: 'lowongan-detail', params: { id: '7' } });
  });

  it('alamat per perusahaan yang sempat dipakai dialihkan ke portal gabungan', () => {
    const target = (path) => { const to = router.resolve(path); return to.matched[0].redirect(to); };
    expect(target('/bmi/lowongan')).toEqual({ name: 'kuota', query: { perusahaan: 'bmi' } });
    expect(target('/dtech/lowongan/7#daftar')).toMatchObject({ name: 'lowongan-detail', params: { id: '7' }, hash: '#daftar' });
    expect(router.resolve('/bmi').matched[0].redirect).toEqual({ name: 'beranda-publik' });
    expect(router.resolve('/kuota?jurusan=3').matched[0].path).toBe('/kuota');
  });

  it('alamat lain tidak tertangkap sebagai nama perusahaan', () => {
    expect(router.resolve('/masuk').name).toBe('masuk');
    expect(router.resolve('/beranda').name).toBe('beranda');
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

describe('Data PKL digabung ke Master Data', () => {
  it('/laporan dialihkan ke Master Data dengan saringan periode dan filter yang sama', () => {
    const target = (path) => { const to = router.resolve(path); return to.matched[0].redirect(to); };
    expect(target('/laporan?jenis=kunci&periode=2026-10&divisi=3&cari=andi')).toEqual({ name: 'peserta', query: { periode: '2026-10', divisi: '3', cari: 'andi' } });
    expect(target('/laporan?tahun=2025&status=aktif')).toEqual({ name: 'peserta', query: { periode: '2025', status: 'aktif' } });
    expect(target('/laporan')).toEqual({ name: 'peserta', query: { periode: String(new Date().getFullYear()) } });
  });
});
