import { prisma } from '../../config/prisma.js';
import { toDateString } from '../../utils/dates.js';

const include = {
  participant: {
    select: {
      id: true, kodePeserta: true, nama: true, divisionId: true, workshopId: true, tanggalSelesai: true, status: true,
      school: { select: { name: true } }, division: { select: { name: true } }, workshop: { select: { name: true } },
      request: { select: { pic: { select: { name: true, email: true, isActive: true } } } },
    },
  },
};
const toExtension = (row) => row && {
  ...row,
  tanggalSelesaiLama: toDateString(row.tanggalSelesaiLama),
  tanggalSelesaiBaru: toDateString(row.tanggalSelesaiBaru),
  participant: { ...row.participant, tanggalSelesai: toDateString(row.participant.tanggalSelesai) },
};

export const findById = async (id, db = prisma) => toExtension(await db.extensionRequest.findUnique({ where: { id }, include }));
export const findMany = async (where, page) => {
  const [rows, total] = await prisma.$transaction([prisma.extensionRequest.findMany({ where, ...page, include }), prisma.extensionRequest.count({ where })]);
  return [rows.map(toExtension), total];
};
export const countPending = (participantId) => prisma.extensionRequest.count({ where: { participantId, status: { in: ['diajukan', 'disetujui_divisi'] } } });
export const create = (data, db) => db.extensionRequest.create({ data });
export const updateIfStatus = (id, status, data, db) => db.extensionRequest.updateMany({ where: { id, status }, data });
export const update = (id, data, db) => db.extensionRequest.update({ where: { id }, data });
