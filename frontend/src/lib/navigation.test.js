import { describe, expect, it } from 'vitest';
import { menuFor } from './navigation';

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
