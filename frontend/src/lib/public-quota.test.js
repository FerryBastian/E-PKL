import { describe, expect, it } from 'vitest';
import { closingSoon, daysLeft, dueLabel, dueParts, placeLabel } from './public-quota';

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
