import { describe, expect, it } from 'vitest';
import { hasMoreMenu, menuFor, tabsFor } from './navigation';

describe('menu instansi', () => {
  it('lowongan tidak lagi punya menu sendiri karena sudah menjadi tab Pengajuan PKL', () => {
    const names = menuFor('pemohon').map((item) => item.to.name);
    expect(names).toContain('pengajuan-saya');
    expect(names).not.toContain('lowongan-siswa');
  });

  it('rekap absensi tidak ada di menu instansi karena absensinya sudah di Monitoring siswa', () => {
    const names = menuFor('pemohon').map((item) => item.to.name);
    expect(names).toContain('monitoring-siswa');
    expect(names).not.toContain('absensi');
  });

  it('HRD dan Divisi tetap punya menu rekap absensi', () => {
    expect(menuFor('hrd').map((item) => item.to.name)).toContain('absensi');
    expect(menuFor('divisi').map((item) => item.to.name)).toContain('absensi');
  });
});

describe('bilah bawah HP', () => {
  const names = (role) => tabsFor(role).map((tab) => tab.to.name);

  it('HRD dan admin mendapat tujuan harian, sisanya tetap di laci Menu', () => {
    for (const role of ['hrd', 'admin']) {
      expect(names(role)).toEqual(['beranda', 'seleksi', 'peserta', 'pesan-instansi']);
      expect(hasMoreMenu(role)).toBe(true);
    }
  });

  it('Divisi mendapat tujuan yang dipakai Divisi, bukan milik HRD', () => {
    expect(names('divisi')).toEqual(['beranda', 'kebutuhan', 'peserta-divisi', 'penilaian']);
    expect(hasMoreMenu('divisi')).toBe(true);
  });

  it('instansi punya empat menu dan semuanya muat, jadi tidak perlu tombol Menu', () => {
    expect(names('pemohon')).toEqual(['pengajuan-saya', 'monitoring-siswa', 'identitas-instansi', 'pesan-hrd']);
    expect(hasMoreMenu('pemohon')).toBe(false);
  });

  it('setiap tab adalah menu yang boleh dibuka perannya, dengan ikon dan label pendek', () => {
    for (const role of ['admin', 'hrd', 'divisi', 'pemohon']) {
      const allowed = menuFor(role).map((item) => item.to.name);
      for (const tab of tabsFor(role)) {
        expect(allowed).toContain(tab.to.name);
        expect(tab.icon).toBeTruthy();
        expect(tab.label.length).toBeLessThanOrEqual(10);
      }
    }
  });

  it('peran tanpa menu tidak mendapat tab', () => {
    expect(tabsFor(undefined)).toEqual([]);
    expect(hasMoreMenu(undefined)).toBe(false);
  });
});

describe('menu mahasiswa', () => {
  const names = (user) => menuFor('mahasiswa', user).map((item) => item.to.name);
  const tabs = (user) => tabsFor('mahasiswa', user).map((tab) => tab.to.name);

  it('Cari lowongan tampil sebelum diterima dan hilang selama magang berjalan', () => {
    expect(names({ pklBerjalan: false })).toEqual(['lamaran-saya', 'lowongan-siswa', 'profil-mahasiswa']);
    expect(names({ pklBerjalan: true })).toEqual(['lamaran-saya', 'profil-mahasiswa']);
    expect(names({ pklBerjalan: false, pklDikembalikan: true })).toEqual(['lamaran-saya', 'profil-mahasiswa']);
    expect(tabs({ pklBerjalan: true })).toEqual(['lamaran-saya', 'profil-mahasiswa']);
    expect(hasMoreMenu('mahasiswa', { pklBerjalan: true })).toBe(false);
  });
});

describe('menu instansi', () => {
  const names = (user) => menuFor('pemohon', user).map((item) => item.to.name);

  it('Monitoring siswa dan Chat HRD disembunyikan selama akun menunggu persetujuan bergabung', () => {
    expect(names({ institutionPending: false })).toEqual(['pengajuan-saya', 'monitoring-siswa', 'identitas-instansi', 'pesan-hrd']);
    expect(names({ institutionPending: true })).toEqual(['pengajuan-saya', 'identitas-instansi']);
    expect(tabsFor('pemohon', { institutionPending: true }).map((tab) => tab.to.name)).toEqual(['pengajuan-saya', 'identitas-instansi']);
  });
});
