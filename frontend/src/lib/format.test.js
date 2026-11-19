import { describe, expect, it } from 'vitest';
import { formatAgo, formatCutoffPeriod, formatDate, formatDateLong, formatDateTime, formatMonth, formatNumber, formatTime, maskAccount } from './format';

describe('format', () => {
  it('tanggal kalender tidak bergeser zona', () => {
    expect(formatDate('2026-01-26')).toBe('26 Jan 2026');
    expect(formatDateLong('2026-01-26')).toBe('Senin, 26 Januari 2026');
    expect(formatDate('2026-12-31')).toBe('31 Des 2026');
  });

  it('waktu kejadian ditampilkan dalam WIB', () => {
    expect(formatTime('2026-01-26T01:00:00Z')).toBe('08.00 WIB');
    expect(formatDateTime('2026-01-25T17:30:00Z')).toBe('26 Jan 2026, 00.30 WIB');
  });

  it('angka dan rekening', () => {
    expect(formatNumber(1250)).toBe('1.250');
    expect(maskAccount('1234567890')).toBe('•••• 7890');
    expect(formatDate(null)).toBe('');
  });
});

describe('periode cut-off', () => {
  it('sesuai format DESIGN.md bagian 3', () => {
    expect(formatCutoffPeriod('2026-02', '2026-01-26', '2026-02-25')).toBe('Februari 2026 (26 Jan – 25 Feb)');
    expect(formatCutoffPeriod('2027-01', '2026-12-26', '2027-01-25')).toBe('Januari 2027 (26 Des – 25 Jan)');
  });
});

describe('formatMonth', () => {
  it('menulis nilai input bulan sebagai bulan dan tahun', () => {
    expect(formatMonth('2026-11')).toBe('November 2026');
    expect(formatMonth('2027-01')).toBe('Januari 2027');
  });
  it('nilai kosong tetap kosong', () => {
    expect(formatMonth('')).toBe('');
  });
});

describe('formatAgo', () => {
  const now = new Date('2026-11-19T03:00:00Z');
  it('menit dan jam untuk hari yang sama, tanggal dan jam setelah sehari', () => {
    expect(formatAgo('2026-11-19T02:59:40Z', now)).toBe('Baru saja');
    expect(formatAgo('2026-11-19T02:55:00Z', now)).toBe('5 menit lalu');
    expect(formatAgo('2026-11-19T00:00:00Z', now)).toBe('3 jam lalu');
    expect(formatAgo('2026-11-17T03:00:00Z', now)).toBe('17 Nov 2026, 10.00 WIB');
    expect(formatAgo(null, now)).toBe('');
  });
});
