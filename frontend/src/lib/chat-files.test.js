import { describe, expect, it } from 'vitest';
import { chatFileError, chatPreview, isImage, messagePreview } from './chat-files';

const file = (name, type, size = 1000) => ({ name, type, size });

describe('chatFileError', () => {
  it.each([
    ['foto.jpg', 'image/jpeg'], ['foto.PNG', 'image/png'], ['foto.webp', 'image/webp'], ['surat.pdf', 'application/pdf'],
    ['data.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ['surat.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['tanpa-tipe.docx', ''],
  ])('menerima %s', (name, type) => {
    expect(chatFileError(file(name, type), 5)).toBeNull();
  });

  it.each([['skrip.exe', 'application/x-msdownload'], ['gambar.svg', 'image/svg+xml'], ['arsip.zip', 'application/zip'], ['catatan.txt', 'text/plain']])('menolak %s', (name, type) => {
    expect(chatFileError(file(name, type), 5)).toBe(`${name} tidak bisa dikirim. Gunakan gambar, PDF, Word, atau Excel.`);
  });

  it('gambar memakai batas gambar, PDF tetap batas umum (2026-11-16)', () => {
    const MB = 1024 * 1024;
    expect(chatFileError(file('foto.jpg', 'image/jpeg', 2 * MB), 5, 1)).toBe('foto.jpg melebihi batas 1 MB.');
    expect(chatFileError(file('surat.pdf', 'application/pdf', 2 * MB), 5, 1)).toBeNull();
  });

  it('menolak file di atas batas ukuran', () => {
    expect(chatFileError(file('besar.pdf', 'application/pdf', 6 * 1024 * 1024), 5)).toBe('besar.pdf melebihi batas 5 MB.');
    expect(chatFileError(file('pas.pdf', 'application/pdf', 5 * 1024 * 1024), 5)).toBeNull();
  });
});

describe('chatPreview', () => {
  it('teks diutamakan', () => {
    expect(chatPreview({ isi: 'Ini denah', fileName: 'a.png', fileMime: 'image/png' })).toBe('Ini denah');
  });
  it('pesan tanpa teks menyebut jenis lampirannya', () => {
    expect(chatPreview({ isi: '', fileName: 'a.png', fileMime: 'image/png' })).toBe('Mengirim gambar');
    expect(chatPreview({ isi: '', fileName: 'surat.pdf', fileMime: 'application/pdf' })).toBe('Mengirim surat.pdf');
  });
});

describe('isImage', () => {
  it('membedakan gambar dari dokumen', () => {
    expect(isImage('image/png')).toBe(true);
    expect(isImage('application/pdf')).toBe(false);
    expect(isImage(undefined)).toBe(false);
  });
});

describe('messagePreview', () => {
  it('pesan yang dihapus tertulis Pesan dihapus', () => {
    expect(messagePreview({ isi: '', file: null, deletedAt: '2026-11-04T01:00:00.000Z' })).toBe('Pesan dihapus');
  });

  it('pesan berfile memakai data file pada pesan', () => {
    expect(messagePreview({ isi: '', file: { originalName: 'surat.pdf', mime: 'application/pdf' }, deletedAt: null })).toBe('Mengirim surat.pdf');
  });
});
