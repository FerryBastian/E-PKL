import { describe, expect, it } from 'vitest';
import { statusLabel, statusTone, statuses } from './status';

describe('status', () => {
  it('setiap status punya label dan nada yang dikenal', () => {
    for (const [value, { label, tone }] of Object.entries(statuses)) {
      expect(label, value).toBeTruthy();
      expect(['netral', 'warn', 'info', 'sukses', 'bahaya']).toContain(tone);
    }
  });

  it('mengikuti pengelompokan DESIGN.md bagian 6', () => {
    expect([statusLabel('perlu_revisi'), statusTone('perlu_revisi')]).toEqual(['Perlu Revisi', 'warn']);
    expect(statusTone('terpenuhi')).toBe('sukses');
    expect(statusTone('dibuka')).toBe('info');
    expect(statusTone('kedaluwarsa')).toBe('bahaya');
    expect(statusTone('draft')).toBe('netral');
    expect(statusLabel('tidak_dikenal')).toBe('tidak_dikenal');
  });

  it('jadwal interview yang tidak terpakai ditulis ditutup, karena tidak selalu berarti diganti', () => {
    expect([statusLabel('dijadwal_ulang'), statusTone('dijadwal_ulang')]).toEqual(['Jadwal Ditutup', 'netral']);
  });
});
