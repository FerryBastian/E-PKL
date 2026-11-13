import { prisma } from '../../config/prisma.js';
import { currentCompanyId } from '../../utils/company-context.js';

// Sekolah dipakai bersama kedua perusahaan, tetapi MOU milik satu perusahaan. Ekstensi Prisma tidak menyaring relasi yang
// di-include dari model bersama, jadi MOU disaring di sini (audit keamanan 2026-11-13).
export const mouOfCompany = () => (currentCompanyId() ? { companyId: currentCompanyId() } : {});

// MOU yang relevan untuk ringkasan status di daftar sekolah (draft tidak menentukan status, tapi ditampilkan).
const mouSummarySelect = () => ({
  where: { status: { in: ['draft', 'aktif', 'kedaluwarsa'] }, ...mouOfCompany() },
  select: { id: true, status: true, tanggalMulai: true, tanggalBerakhir: true, fromInstitution: true },
  orderBy: [{ tanggalBerakhir: 'desc' }, { id: 'desc' }],
});

export const findMany = (where, page) => prisma.$transaction([
  prisma.school.findMany({ where, ...page, include: { mous: mouSummarySelect() } }),
  prisma.school.count({ where }),
]);
export const findActiveById = (id, db = prisma) => db.school.findFirst({ where: { id, deletedAt: null } });
export const findDetail = (id) => prisma.school.findFirst({ where: { id, deletedAt: null }, include: { mous: mouSummarySelect() } });
export const create = (data) => prisma.school.create({ data });
export const update = (id, data) => prisma.school.update({ where: { id }, data });
