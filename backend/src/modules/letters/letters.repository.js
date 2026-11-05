import { prisma } from '../../config/prisma.js';
import { fromDateString, toDateString } from '../../utils/dates.js';

const include = {
  school: { select: { id: true, name: true } },
  participant: { select: { id: true, kodePeserta: true, nama: true } },
  application: { select: { id: true, noRegistrasi: true } },
  file: { select: { id: true, originalName: true, size: true } },
  deliveries: { orderBy: { id: 'asc' } },
};
const toLetter = (row) => row && { ...row, tanggal: toDateString(row.tanggal) };

export const findActiveTemplate = (type, db = prisma) => db.letterTemplate.findFirst({ where: { type, isActive: true }, orderBy: { version: 'desc' } });
export const create = async ({ tanggal, ...data }, db) => toLetter(await db.letter.create({ data: { ...data, tanggal: fromDateString(tanggal) }, include }));
export const setStatus = (id, status, db) => db.letter.update({ where: { id }, data: { status } });
export const addDelivery = (data, db) => db.letterDelivery.create({ data });
export const findById = async (id) => toLetter(await prisma.letter.findUnique({ where: { id }, include }));
export const findMany = async (where, page) => {
  const [rows, total] = await prisma.$transaction([prisma.letter.findMany({ where, ...page, include }), prisma.letter.count({ where })]);
  return [rows.map(toLetter), total];
};
// Jumlah per jenis untuk filter Asal surat. Setiap jenis punya satu asal, jadi tidak perlu kolom asal tersendiri.
export const countByType = async (where) => {
  const rows = await prisma.letter.groupBy({ by: ['type'], where, _count: { _all: true } });
  return Object.fromEntries(rows.map((row) => [row.type, row._count._all]));
};
export const findByParticipant = async (participantId) => (await prisma.letter.findMany({ where: { participantId }, include, orderBy: { id: 'asc' } })).map(toLetter);
// Status pengiriman dibaca dari outbox, karena worker yang benar-benar mengirim.
export const outboxStatus = (ids) => prisma.notificationOutbox.findMany({ where: { id: { in: ids } }, select: { id: true, status: true, sentAt: true, lastError: true } });
export const update = (id, data, db) => db.letter.update({ where: { id }, data });
export const applicationContact = async (applicationStudentId, db = prisma) => (await db.applicationStudent.findUnique({
  where: { id: applicationStudentId }, select: { application: { select: { contactEmail: true } } },
}))?.application.contactEmail ?? null;
