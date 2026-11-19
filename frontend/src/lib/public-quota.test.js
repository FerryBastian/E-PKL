import { describe, expect, it } from 'vitest';
import { closingSoon, daysLeft, dueLabel, dueParts, majorMismatch, placeLabel } from './public-quota';

describe('hitungan lowongan publik', () => {
  it('menghitung sisa hari termasuk pergantian bulan', () => {
    expect(daysLeft('2026-12-01', '2026-11-28')).toBe(3);
    expect(daysLeft('2026-11-02', '2026-11-02')).toBe(0);
  });
  it('label tenggat dan penanda segera ditutup', () => {
    expect(dueLabel('2026-11-02', '2026-11-02')).toBe('Ditutup hari ini');
    expect(dueLabel('2026-11-03', '2026-11-02')).toBe('Ditutup besok');
    expect(dueLabel('2026-11-12', '2026-11-02')).toBe('10 hari lagi');
    expect(closingSoon('2026-11-09', '2026-11-02')).toBe(true);
    expect(closingSoon('2026-11-10', '2026-11-02')).toBe(false);
  });
  it('sisa hari dipecah menjadi angka besar dan label kecil', () => {
    expect(dueParts('2026-11-02', '2026-11-02')).toEqual({ value: 'Hari ini', label: 'ditutup' });
    expect(dueParts('2026-11-03', '2026-11-02')).toEqual({ value: 'Besok', label: 'ditutup' });
    expect(dueParts('2026-11-12', '2026-11-02')).toEqual({ value: 10, label: 'hari lagi' });
  });
  it('nama penempatan tanpa workshop', () => {
    expect(placeLabel({ division: { name: 'Produksi' }, workshop: null })).toBe('Produksi');
    expect(placeLabel({ division: { name: 'Produksi' }, workshop: { name: 'WS Perakitan' } })).toBe('Produksi, WS Perakitan');
  });
});

describe('jurusan pendaftar mandiri', () => {
  const quota = { majors: [{ id: 1, name: 'Teknik Mesin' }, { id: 2, name: 'Teknik Elektro' }] };
  it('hanya untuk mahasiswa dengan jurusan tercatat yang tidak dibuka di program itu', () => {
    expect(majorMismatch(quota, { role: 'mahasiswa', jurusanId: 3 })).toBe('Jurusan Anda tidak dibuka di program ini. Jurusan yang dibuka: Teknik Mesin, Teknik Elektro.');
    expect(majorMismatch(quota, { role: 'mahasiswa', jurusanId: 2 })).toBeNull();
    expect(majorMismatch(quota, { role: 'mahasiswa', jurusanId: null })).toBeNull();
    expect(majorMismatch(quota, { role: 'pemohon', jurusanId: 3 })).toBeNull();
  });
});
