import { prisma } from '../../config/prisma.js';

const listInclude = {
  school: { select: { id: true, name: true } },
  file: { select: { id: true, originalName: true, mime: true, size: true } },
};
const detailInclude = {
  ...listInclude,
  mou: { select: { id: true, nomor: true, status: true } },
  logs: { orderBy: { id: 'asc' }, include: { actor: { select: { id: true, name: true } } } },
};

export const findMany = (where, page) => prisma.$transaction([
  prisma.mouProposal.findMany({ where, ...page, include: listInclude }),
  prisma.mouProposal.count({ where }),
]);
export const findById = (id, db = prisma) => db.mouProposal.findUnique({ where: { id }, include: detailInclude });
export const create = (data, db) => db.mouProposal.create({ data });
export const update = (id, data, db) => db.mouProposal.update({ where: { id }, data });
// Bersyarat pada status lama supaya dua transisi bersamaan tidak sama-sama berhasil.
export const updateIfStatus = (id, status, data, db) => db.mouProposal.updateMany({ where: { id, status }, data });
export const addLog = (data, db) => db.mouProposalLog.create({ data });
