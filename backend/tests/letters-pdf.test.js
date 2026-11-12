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

// Blok tanda tangan seperti template klien (2026-11-12): tanda tangan dan cap/logo surat di belakang "Hormat Kami",
// huruf Times New Roman (Times-Roman bawaan PDF).
describe('tanda tangan dan huruf surat', () => {
  const images = (pdf) => (pdf.toString('latin1').match(/\/Subtype \/Image/g) ?? []).length;

  it('tanda tangan dan cap surat dimuat bila ada; yang rusak dilewati', async () => {
    const both = images(await letter({ signature: png, stamp: png }));
    const one = images(await letter({ signature: png, stamp: Buffer.from('rusak') }));
    expect(images(await letter({}))).toBe(0);
    expect(one).toBeGreaterThan(0);
    expect(both).toBeGreaterThan(one);
  });

  it('surat keterangan (tanpa nomor) tidak mencetak baris Nomor dan Perihal', async () => {
    const pdf = await renderLetterPdf({ company, nomor: '001/UJI', tanggal: '10 November 2026', perihal: 'Uji', showNumber: false, paragraphs: ['Isi surat.'] });
    const withNumber = await letter({});
    expect(pdf.length).toBeLessThan(withNumber.length);
  });

  it('surat memakai Times-Roman dan Times-Bold', async () => {
    const pdf = (await letter({})).toString('latin1');
    expect(pdf).toContain('/BaseFont /Times-Roman');
    expect(pdf).toContain('/BaseFont /Times-Bold');
  });
});
