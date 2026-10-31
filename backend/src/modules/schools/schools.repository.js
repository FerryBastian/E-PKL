import { prisma } from '../../config/prisma.js';

// MOU yang relevan untuk ringkasan status di daftar sekolah (draft tidak menentukan status, tapi ditampilkan).
const mouSummarySelect = {
  where: { status: { in: ['draft', 'aktif', 'kedaluwarsa'] } },
  select: { id: true, status: true, tanggalMulai: true, tanggalBerakhir: true },
  orderBy: [{ tanggalBerakhir: 'desc' }, { id: 'desc' }],
};

export const findMany = (where, page) => prisma.$transaction([
  prisma.school.findMany({ where, ...page, include: { mous: mouSummarySelect } }),
  prisma.school.count({ where }),
]);
export const findActiveById = (id, db = prisma) => db.school.findFirst({ where: { id, deletedAt: null } });
export const findDetail = (id) => prisma.school.findFirst({ where: { id, deletedAt: null }, include: { mous: mouSummarySelect } });
export const create = (data) => prisma.school.create({ data });
export const update = (id, data) => prisma.school.update({ where: { id }, data });

// Sekolah dengan MOU yang berlaku pada tanggal tertentu; hanya id dan nama (dipakai portal publik).
export const findWithActiveMou = (date) => prisma.school.findMany({
  where: { deletedAt: null, mous: { some: { status: 'aktif', tanggalMulai: { lte: date }, tanggalBerakhir: { gte: date } } } },
  select: { id: true, name: true },
  orderBy: { name: 'asc' },
});
