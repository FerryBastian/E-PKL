import { describe, expect, it } from 'vitest';
import { dataFormProgress } from './data-form-progress';

const emptyForm = { tempatLahir: '', tanggalLahir: '', alamat: '', phone: '', phoneWali: '', bankName: null, noRekening: '', namaPemilikRekening: '', hubunganPemilik: '',
  namaOrangTua: '', pekerjaanOrangTua: '', butuhUangSaku: '', alasanUangSaku: '' };
const fullForm = { ...emptyForm, tempatLahir: 'Bekasi', tanggalLahir: '2005-01-02', alamat: 'Jl. Melati 1', phone: '0812', bankName: 'BCA', noRekening: '123', namaPemilikRekening: 'Rani', hubunganPemilik: 'sendiri',
  namaOrangTua: 'Siti', pekerjaanOrangTua: 'Guru', butuhUangSaku: 'ya' };
const docs = [{ type: 'kk', required: true, status: null }, { type: 'surat_pernyataan', required: true, status: null }, { type: 'bpjs', required: false, status: null }];
const state = (overrides = {}) => dataFormProgress({ form: fullForm, documents: { kk: { name: 'kk.pdf' }, surat_pernyataan: { name: 'scan.jpg' } }, docs, savedAccount: null, isMinor: false, ...overrides });
const doneOf = (sections, label) => sections.find((s) => s.label === label).done;

describe('kemajuan formulir data diri', () => {
  it('urutannya sama dengan bagian formulir dan semuanya belum selesai saat kosong', () => {
    const sections = dataFormProgress({ form: emptyForm, documents: {}, docs, savedAccount: null, isMinor: false });
    expect(sections.map((s) => s.label)).toEqual(['Identitas', 'Kontak', 'Rekening', 'Pernyataan', 'Dokumen']);
    expect(sections.every((s) => !s.done)).toBe(true);
  });

  it('semua bagian selesai saat isian wajib terpenuhi', () => {
    expect(state().every((s) => s.done)).toBe(true);
  });

  it('isian spasi saja tidak dianggap terisi', () => {
    expect(doneOf(state({ form: { ...fullForm, alamat: '   ' } }), 'Identitas')).toBe(false);
  });

  it('nomor HP wali hanya wajib bagi peserta di bawah 18 tahun', () => {
    expect(doneOf(state({ isMinor: true }), 'Kontak')).toBe(false);
    expect(doneOf(state({ isMinor: true, form: { ...fullForm, phoneWali: '0813' } }), 'Kontak')).toBe(true);
  });

  it('rekening tersimpan boleh tidak diketik ulang', () => {
    expect(doneOf(state({ form: { ...fullForm, noRekening: '' } }), 'Rekening')).toBe(false);
    expect(doneOf(state({ form: { ...fullForm, noRekening: '' }, savedAccount: '•••• 1234' }), 'Rekening')).toBe(true);
  });

  it('dokumen opsional tidak menahan, dokumen ditolak harus diunggah ulang', () => {
    expect(doneOf(state({ documents: {} }), 'Dokumen')).toBe(false);
    expect(doneOf(state({ documents: {}, docs: [{ type: 'kk', required: true, status: 'menunggu' }] }), 'Dokumen')).toBe(true);
    expect(doneOf(state({ documents: {}, docs: [{ type: 'kk', required: true, status: 'ditolak' }] }), 'Dokumen')).toBe(false);
    expect(doneOf(state({ documents: { kk: { name: 'baru.pdf' } }, docs: [{ type: 'kk', required: true, status: 'ditolak' }] }), 'Dokumen')).toBe(true);
  });

  it('surat pernyataan: isian orang tua dan pilihan uang saku, lalu scan; terpisah dari bagian Dokumen', () => {
    expect(doneOf(state({ form: { ...fullForm, butuhUangSaku: '' } }), 'Pernyataan')).toBe(false);
    expect(doneOf(state({ documents: { kk: { name: 'kk.pdf' } } }), 'Pernyataan')).toBe(false);
    expect(doneOf(state({ documents: { kk: { name: 'kk.pdf' } } }), 'Dokumen')).toBe(true);
  });
});
