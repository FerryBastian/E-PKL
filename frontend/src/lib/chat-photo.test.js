import { afterEach, describe, expect, it, vi } from 'vitest';
import { compressPhoto, fitWithin, photoFileName, shrinkImage } from './chat-photo';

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

// Batas gambar 1 MB (2026-11-16): foto JPG dikecilkan bertahap sampai muat, PNG dibiarkan.
describe('shrinkImage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const MB = 1024 * 1024;
  const big = (name, type) => new File([new Uint8Array(3 * MB)], name, { type });

  it('foto JPG di atas batas dikecilkan sampai muat; namanya tetap dengan akhiran .jpg', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 4000, height: 3000, close: vi.fn() }));
    const sizes = [1.4 * MB, 0.8 * MB];
    const drawn = [];
    vi.spyOn(document, 'createElement').mockImplementation(() => ({
      getContext: () => ({ drawImage: (_, x, y, w, h) => drawn.push([w, h]) }),
      toBlob: (resolve) => resolve(new Blob([new Uint8Array(sizes.shift())], { type: 'image/jpeg' })),
    }));
    const result = await shrinkImage(big('KTP Budi.jpeg', 'image/jpeg'), MB);
    expect(result.name).toBe('KTP Budi.jpg');
    expect(result.size).toBeLessThanOrEqual(MB);
    expect(drawn).toEqual([[2000, 1500], [1600, 1200]]);
  });

  it('PNG, PDF, dan file yang sudah muat dikembalikan apa adanya', async () => {
    const bitmap = vi.fn();
    vi.stubGlobal('createImageBitmap', bitmap);
    const png = big('logo.png', 'image/png');
    const pdf = big('surat.pdf', 'application/pdf');
    const small = new File(['x'], 'kecil.jpg', { type: 'image/jpeg' });
    expect(await shrinkImage(png, MB)).toBe(png);
    expect(await shrinkImage(pdf, MB)).toBe(pdf);
    expect(await shrinkImage(small, MB)).toBe(small);
    expect(bitmap).not.toHaveBeenCalled();
  });
});
