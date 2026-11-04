import { describe, expect, it } from 'vitest';
import { menuFor } from './navigation';

describe('menu instansi', () => {
  it('lowongan tidak lagi punya menu sendiri karena sudah menjadi tab Pengajuan PKL', () => {
    const names = menuFor('pemohon').map((item) => item.to.name);
    expect(names).toContain('pengajuan-saya');
    expect(names).not.toContain('lowongan-siswa');
  });
});
