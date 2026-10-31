import { describe, expect, it } from 'vitest';
import { formatDate, formatDateLong, formatDateTime, formatNumber, formatTime, maskAccount } from './format';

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
