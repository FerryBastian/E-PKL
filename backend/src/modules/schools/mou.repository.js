import { prisma } from '../../config/prisma.js';
import { fromDateString, toDateString } from '../../utils/dates.js';

const include = {
  school: { select: { id: true, name: true } },
  file: { select: { id: true, originalName: true, mime: true, size: true } },
  validator: { select: { id: true, name: true } },
};

// Kolom @db.Date dikembalikan sebagai string "YYYY-MM-DD" (instruksi bagian 3 butir 2).
export const toMou = (row) => row && ({
  ...row,
  tanggalMulai: toDateString(row.tanggalMulai),
  tanggalBerakhir: toDateString(row.tanggalBerakhir),
});

const toData = (data) => {
  const out = { ...data };
  if ('tanggalMulai' in data) out.tanggalMulai = fromDateString(data.tanggalMulai);
  if ('tanggalBerakhir' in data) out.tanggalBerakhir = fromDateString(data.tanggalBerakhir);
  return out;
};

export const findById = async (id, db = prisma) => toMou(await db.mou.findUnique({ where: { id }, include }));
export const findBySchool = async (schoolId) => (await prisma.mou.findMany({
  where: { schoolId },
  include,
  orderBy: [{ createdAt: 'desc' }],
})).map(toMou);
export const create = async (data, db) => toMou(await db.mou.create({ data: toData(data), include }));
export const update = async (id, data, db) => toMou(await db.mou.update({ where: { id }, data: toData(data), include }));

export const countActiveOn = (schoolId, date, db = prisma) => db.mou.count({
  where: { schoolId, status: 'aktif', tanggalMulai: { lte: fromDateString(date) }, tanggalBerakhir: { gte: fromDateString(date) } },
});

export const findActiveEndingBetween = async (from, to, db = prisma) => (await db.mou.findMany({
  where: { status: 'aktif', tanggalBerakhir: { gte: fromDateString(from), lte: fromDateString(to) }, school: { deletedAt: null } },
  include,
  orderBy: { tanggalBerakhir: 'asc' },
})).map(toMou);

export const findActiveEndedBefore = (date, db = prisma) => db.mou.findMany({
  where: { status: 'aktif', tanggalBerakhir: { lt: fromDateString(date) } },
  select: { id: true, status: true, tanggalBerakhir: true },
});

export const markExpired = (id, db) => db.mou.updateMany({ where: { id, status: 'aktif' }, data: { status: 'kedaluwarsa' } });

export const findFile = (id, db = prisma) => db.file.findFirst({ where: { id, deletedAt: null } });
