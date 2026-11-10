import { describe, expect, it } from 'vitest';
import { renderLetterPdf } from '../src/modules/letters/letters.pdf.js';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const company = { name: 'PT Uji', address: 'Jl. Uji 1', city: 'Salatiga', signerName: 'Penanda', signerTitle: 'HRD' };
const letter = (extra) => renderLetterPdf({ company: { ...company, ...extra }, nomor: '001/UJI', tanggal: '10 November 2026', perihal: 'Uji', paragraphs: ['Isi surat.'] });

// Kop surat gambar per perusahaan (review klien butir 9): dipakai bila ada; tanpa gambar atau gambar rusak, kop teks.
describe('kop surat', () => {
  it('gambar kop dimuat ke PDF bila perusahaan punya kop', async () => {
    expect((await letter({ kop: png })).toString('latin1')).toContain('/Subtype /Image');
    expect((await letter({ kop: null })).toString('latin1')).not.toContain('/Subtype /Image');
  });

  it('gambar kop yang rusak dilewati dan surat tetap terbit', async () => {
    const pdf = await letter({ kop: Buffer.from('bukan gambar') });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.toString('latin1')).not.toContain('/Subtype /Image');
  });
});
