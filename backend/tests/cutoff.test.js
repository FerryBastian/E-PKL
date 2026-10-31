import { describe, expect, it } from 'vitest';
import { getCutoffPeriodOf, getCutoffRange } from '../src/utils/cutoff.js';

describe('periode cut-off 26-25 (instruksi 7.5)', () => {
  it('kasus wajib instruksi', () => {
    expect(getCutoffPeriodOf('2026-01-26')).toEqual({ year: 2026, month: 2 });
    expect(getCutoffPeriodOf('2026-02-25')).toEqual({ year: 2026, month: 2 });
    expect(getCutoffPeriodOf('2026-12-26')).toEqual({ year: 2027, month: 1 });
  });

  it('rentang periode termasuk pergantian bulan dan tahun', () => {
    expect(getCutoffRange(2026, 2)).toEqual({ start: '2026-01-26', end: '2026-02-25' });
    expect(getCutoffRange(2027, 1)).toEqual({ start: '2026-12-26', end: '2027-01-25' });
    expect(getCutoffRange(2026, 3)).toEqual({ start: '2026-02-26', end: '2026-03-25' });
  });

  it('batas tanggal dari settings dan tanggal yang melewati akhir bulan', () => {
    expect(getCutoffRange(2026, 3, 29, 28)).toEqual({ start: '2026-02-28', end: '2026-03-28' });
    expect(getCutoffRange(2026, 5, 1, 31)).toEqual({ start: '2026-04-01', end: '2026-05-31' });
    expect(getCutoffPeriodOf('2026-03-28', 29)).toEqual({ year: 2026, month: 3 });
    expect(getCutoffPeriodOf('2026-03-29', 29)).toEqual({ year: 2026, month: 4 });
  });

  it('setiap tanggal masuk tepat satu periode', () => {
    for (let day = new Date('2026-01-01T00:00:00Z'); day < new Date('2028-01-01T00:00:00Z'); day.setUTCDate(day.getUTCDate() + 1)) {
      const date = day.toISOString().slice(0, 10);
      const { year, month } = getCutoffPeriodOf(date);
      const { start, end } = getCutoffRange(year, month);
      expect(date >= start && date <= end, date).toBe(true);
    }
  });
});
