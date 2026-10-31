import { prisma } from '../../config/prisma.js';
import { fromDateString, toDateString } from '../../utils/dates.js';

const DATE_FIELDS = ['tanggalMasuk', 'tanggalSelesai', 'tanggalLahir'];
export const toParticipant = (row) => {
  if (!row) return row;
  const out = { ...row };
  for (const field of DATE_FIELDS) if (field in row) out[field] = toDateString(row[field]);
  return out;
};

export const create = async (data, db) => {
  const out = { ...data };
  for (const field of DATE_FIELDS) if (field in data) out[field] = fromDateString(data[field]);
  return toParticipant(await db.participant.create({ data: out }));
};

// Kuota terisi = semua peserta dari pengajuan ini, termasuk yang keluar di tengah jalan (asumsi instruksi 7.1).
export const countByRequest = (requestId, db = prisma) => db.participant.count({ where: { requestId } });

export const countByRequests = async (requestIds, db = prisma) => {
  const rows = await db.participant.groupBy({ by: ['requestId'], where: { requestId: { in: requestIds } }, _count: { _all: true } });
  return new Map(rows.map((r) => [r.requestId, r._count._all]));
};
