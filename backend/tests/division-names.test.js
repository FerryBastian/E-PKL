import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { OFFICIAL_DIVISIONS, canonicalDivisionName, properCase, supervisorOf } from '../src/modules/references/division-names.js';
import { companyId, resetDb } from './helpers.js';

beforeEach(resetDb);

// Daftar divisi mengikuti file kompetensi klien (permintaan pengguna 2026-11-20).
describe('nama divisi resmi', () => {
  it('46 nama di file klien: 40 DTECH dan 7 BMI, Inventory & Logistic di keduanya', () => {
    expect(OFFICIAL_DIVISIONS.dtech).toHaveLength(40);
    expect(OFFICIAL_DIVISIONS.bmi).toHaveLength(7);
    expect(new Set([...OFFICIAL_DIVISIONS.dtech, ...OFFICIAL_DIVISIONS.bmi]).size).toBe(46);
  });

  it('nama pengawas dalam kurung dibuang dan nama lama diganti nama resmi', () => {
    expect(canonicalDivisionName('ASSEMBLY (Imam)', 'dtech')).toBe('Assembly');
    expect(canonicalDivisionName('ASSEMBLY TS (ILHAM)', 'dtech')).toBe('Assembly');
    expect(canonicalDivisionName('CUTTING - PROCUREMENT (RADEN)', 'dtech')).toBe('Cutting');
    expect(canonicalDivisionName('  op   cnc ', 'dtech')).toBe('Operator CNC');
    expect(canonicalDivisionName('PUNCH', 'dtech')).toBe('Punch');
    expect(canonicalDivisionName('INVENTORY', 'bmi')).toBe('Inventory & Logistic');
    expect(canonicalDivisionName('PRODUKSI', 'bmi')).toBe('Operator CNC Muhasa');
    expect(canonicalDivisionName('Marketing', 'bmi')).toBe('Marketing Retur');
    expect(canonicalDivisionName('Marketing', 'dtech')).toBe('Marketing Mekanikcontent');
    expect(canonicalDivisionName('IT SUPPORT', 'dtech')).toBe('IT Support');
    expect(canonicalDivisionName('DESIGN', 'dtech')).toBe('Design');
    // Nama yang tidak dikenal tetap, hanya tanpa nama pengawas.
    expect(canonicalDivisionName('Divisi Baru (Budi)', 'dtech')).toBe('Divisi Baru');
    expect(canonicalDivisionName('GUDANG ATK (Budi)', 'dtech')).toBe('Gudang ATK');
    expect(supervisorOf('ASSEMBLY TS (ILHAM)')).toBe('Ilham');
    expect(supervisorOf('Painting')).toBeNull();
  });

  it('nama tidak ditulis huruf besar semua, kecuali singkatan sampai tiga huruf', () => {
    expect(properCase('WORKSHOP BENER')).toBe('Workshop Bener');
    expect(properCase('WORKSHOP NP')).toBe('Workshop NP');
    expect(properCase('KANTOR  CANDEN')).toBe('Kantor Canden');
    expect(properCase('R&D')).toBe('R&D');
    // Nama berhuruf campuran dibiarkan.
    expect(properCase('CCMedia')).toBe('CCMedia');
    expect(OFFICIAL_DIVISIONS.dtech.filter((n) => n === n.toUpperCase())).toEqual(['CAM', 'HRD', 'QC', 'R&D', 'GA']);
  });

  it('nama divisi unik per perusahaan tanpa memandang huruf besar kecil', async () => {
    const dtech = await companyId('dtech');
    await prisma.division.create({ data: { name: 'Assembly', companyId: dtech } });
    await expect(prisma.division.create({ data: { name: 'ASSEMBLY', companyId: dtech } })).rejects.toThrow();
    // Perusahaan lain boleh memakai nama yang sama.
    await expect(prisma.division.create({ data: { name: 'Assembly', companyId: await companyId('bmi') } })).resolves.toMatchObject({ name: 'Assembly' });
  });
});
