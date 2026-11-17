import { describe, expect, it, vi } from 'vitest';
import { sizeError } from './upload-rules';

vi.mock('../api/files');
vi.mock('../api/public');

const MB = 1024 * 1024;
const rules = { maxSizeMb: 5, maxImageSizeMb: 1, allowedMimes: ['application/pdf', 'image/jpeg', 'image/png'] };
const file = (type, size) => ({ type, size });

// Batas gambar 1 MB, PDF tetap 5 MB (permintaan pengguna 2026-11-16).
describe('sizeError', () => {
  it('gambar di atas 1 MB ditolak dengan kata gambar; PDF 2 MB diterima', () => {
    expect(sizeError(file('image/png', 1.5 * MB), rules)).toBe('Ukuran gambar 1,5 MB melebihi batas 1 MB. Kecilkan gambar lalu unggah lagi.');
    expect(sizeError(file('application/pdf', 2 * MB), rules)).toBe('');
    expect(sizeError(file('application/pdf', 6 * MB), rules, 'pilih lagi')).toBe('Ukuran file 6 MB melebihi batas 5 MB. Kecilkan file lalu pilih lagi.');
  });

  it('tanpa aturan atau tanpa batas gambar dari server memakai batas umum', () => {
    expect(sizeError(file('image/png', 9 * MB), null)).toBe('');
    expect(sizeError(file('image/png', 2 * MB), { ...rules, maxImageSizeMb: undefined })).toBe('');
  });
});
