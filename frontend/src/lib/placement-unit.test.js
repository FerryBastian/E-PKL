import { describe, expect, it } from 'vitest';
import { isTertuju } from './placement-unit';

const change = { divisiTertujuId: 1, workshopTertujuId: 10 };
const picDivisi = { division: { id: 1 }, workshop: null };
const picWorkshop = (id) => ({ division: { id: 1 }, workshop: { id } });

describe('isTertuju', () => {
  it('PIC tingkat divisi mewakili semua workshop di divisinya', () => {
    expect(isTertuju(picDivisi, change)).toBe(true);
    expect(isTertuju(picDivisi, { divisiTertujuId: 1, workshopTertujuId: null })).toBe(true);
  });

  it('PIC workshop hanya untuk usulan yang tertuju ke workshopnya', () => {
    expect(isTertuju(picWorkshop(10), change)).toBe(true);
    expect(isTertuju(picWorkshop(11), change)).toBe(false);
  });

  it('PIC workshop tidak menyetujui usulan yang tertuju ke divisi tanpa workshop tertentu', () => {
    expect(isTertuju(picWorkshop(10), { divisiTertujuId: 1, workshopTertujuId: null })).toBe(false);
  });

  it('akun divisi lain atau tanpa divisi bukan yang tertuju', () => {
    expect(isTertuju({ division: { id: 2 }, workshop: null }, change)).toBe(false);
    expect(isTertuju({ division: null, workshop: null }, change)).toBe(false);
  });
});
