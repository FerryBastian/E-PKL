import { afterEach, describe, expect, it, vi } from 'vitest';
import { compressPhoto, fitWithin, photoFileName } from './chat-photo';

describe('fitWithin', () => {
  it('foto besar dikecilkan mengikuti sisi terpanjang tanpa mengubah perbandingan', () => {
    expect(fitWithin(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin(3000, 4000, 2000)).toEqual({ width: 1500, height: 2000 });
  });

  it('foto kecil tidak diperbesar', () => {
    expect(fitWithin(1280, 720, 2000)).toEqual({ width: 1280, height: 720 });
  });
});

describe('photoFileName', () => {
  it('nama file memuat tanggal dan jam pengambilan', () => {
    expect(photoFileName(new Date(2026, 10, 4, 9, 5, 7))).toBe('foto-20261104-090507.jpg');
  });
});

describe('compressPhoto', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('gambar yang tidak bisa dibaca browser dikembalikan apa adanya, supaya aturan file biasa yang menilainya', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('tidak didukung')));
    const original = new File(['x'], 'foto.heic', { type: 'image/heic' });
    expect(await compressPhoto(original)).toBe(original);
  });
});
