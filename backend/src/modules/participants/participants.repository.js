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

const detailInclude = {
  school: { select: { id: true, name: true } },
  major: { select: { id: true, name: true } },
  division: { select: { id: true, name: true } },
  workshop: { select: { id: true, name: true } },
  applicant: { select: { id: true, noRegistrasiPeserta: true } },
  request: { select: { id: true, nomor: true } },
  documents: { include: { file: { select: { id: true, originalName: true, mime: true, size: true } } }, orderBy: { type: 'asc' } },
};
const listSelect = {
  id: true, kodePeserta: true, nama: true, status: true, tanggalMasuk: true, tanggalSelesai: true, isMinor: true, createdAt: true, updatedAt: true,
  school: { select: { id: true, name: true } }, major: { select: { id: true, name: true } },
  division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
  documents: { select: { type: true, status: true } },
};

export const findById = async (id, db = prisma) => toParticipant(await db.participant.findFirst({ where: { id, deletedAt: null }, include: detailInclude }));
export const findMany = async (where, page) => {
  const [rows, total] = await prisma.$transaction([
    prisma.participant.findMany({ where: { deletedAt: null, ...where }, ...page, select: listSelect }),
    prisma.participant.count({ where: { deletedAt: null, ...where } }),
  ]);
  return [rows.map(toParticipant), total];
};
export const update = async (id, data, db) => {
  const out = { ...data };
  for (const field of DATE_FIELDS) if (field in data) out[field] = fromDateString(data[field]);
  return db.participant.update({ where: { id }, data: out });
};
export const updateStatusIf = (id, from, data, db) => db.participant.updateMany({ where: { id, status: from }, data });

export const upsertDocument = (participantId, type, fileId, db) => db.participantDocument.upsert({
  where: { participantId_type: { participantId, type } },
  create: { participantId, type, fileId },
  update: { fileId, status: 'diunggah', verifiedBy: null, verifiedAt: null, note: null },
});
export const findDocument = (participantId, type, db = prisma) => db.participantDocument.findUnique({ where: { participantId_type: { participantId, type } } });
export const updateDocument = (id, data, db) => db.participantDocument.update({ where: { id }, data });

export const findForDbisExport = () => prisma.participant.findMany({
  where: { deletedAt: null, dbisStatus: 'belum', status: { in: ['data_lengkap', 'siap_mulai'] } },
  include: { division: { select: { name: true } }, workshop: { select: { name: true } }, school: { select: { name: true } } },
  orderBy: { kodePeserta: 'asc' },
});
export const findByEmail = (email, db = prisma) => db.participant.findFirst({ where: { email, deletedAt: null } });
export const setDbisStatus = (id, value, db) => db.participant.update({
  where: { id },
  data: { dbisStatus: value, dbisActivatedAt: value === 'aktif' ? new Date() : null },
});
export const hasAttended = async (participantId, db = prisma) => (await db.orientationAttendee.count({ where: { participantId, kehadiran: 'hadir' } })) > 0;
