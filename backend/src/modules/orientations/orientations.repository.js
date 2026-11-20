import { prisma } from '../../config/prisma.js';
import { fromDateString, toDateString } from '../../utils/dates.js';
import { toParticipant } from '../participants/participants.repository.js';

const toSession = (row) => row && { ...row, tanggal: toDateString(row.tanggal) };
const attendeeInclude = {
  participant: {
    select: {
      id: true, kodePeserta: true, nama: true, email: true, status: true, dbisStatus: true, tanggalMasuk: true, tanggalSelesai: true,
      school: { select: { name: true } }, division: { select: { name: true } }, workshop: { select: { name: true } },
      // Surat pernyataan peserta (2026-11-20): sudah ditandatangani di pembekalan atau diunggah HRD.
      documents: { where: { type: 'surat_pernyataan' }, select: { status: true, fileId: true } },
    },
  },
};

export const create = async ({ tanggal, ...data }) => toSession(await prisma.orientationSession.create({ data: { ...data, tanggal: fromDateString(tanggal) } }));

export const findMany = async (where, page) => {
  const [rows, total] = await prisma.$transaction([
    prisma.orientationSession.findMany({ where, ...page, include: { attendees: { select: { kehadiran: true } } } }),
    prisma.orientationSession.count({ where }),
  ]);
  return [rows.map((row) => {
    const { attendees, ...rest } = toSession(row);
    const count = (k) => attendees.filter((a) => a.kehadiran === k).length;
    return { ...rest, peserta: { total: attendees.length, hadir: count('hadir'), tidakHadir: count('tidak_hadir'), diundang: count('diundang') } };
  }), total];
};

export const findById = async (id, db = prisma) => {
  const row = await db.orientationSession.findUnique({
    where: { id },
    include: { attendees: { include: attendeeInclude, orderBy: { id: 'asc' } } },
  });
  return row && {
    ...toSession(row),
    attendees: row.attendees.map((a) => ({ ...a, participant: toParticipant(a.participant) })),
  };
};

// Undangan yang masih berlaku (diundang atau hadir) di sesi mana pun; peserta yang tidak hadir boleh diundang lagi.
export const findOpenInvites = (participantIds, db = prisma) => db.orientationAttendee.findMany({
  where: { participantId: { in: participantIds }, kehadiran: { in: ['diundang', 'hadir'] } },
  select: { participantId: true, sessionId: true },
});
export const createAttendee = (data, db) => db.orientationAttendee.upsert({
  where: { sessionId_participantId: { sessionId: data.sessionId, participantId: data.participantId } },
  create: data,
  update: { kehadiran: 'diundang' },
});
export const findAttendee = (sessionId, participantId, db = prisma) => db.orientationAttendee.findUnique({ where: { sessionId_participantId: { sessionId, participantId } } });
export const setAttendance = (id, kehadiran, db) => db.orientationAttendee.update({ where: { id }, data: { kehadiran } });
export const update = async (id, { tanggal, ...data }, db) => toSession(await db.orientationSession.update({
  where: { id }, data: { ...data, ...(tanggal ? { tanggal: fromDateString(tanggal) } : {}) },
}));
export const remove = async (id, db) => {
  await db.orientationAttendee.deleteMany({ where: { sessionId: id } });
  await db.orientationSession.delete({ where: { id } });
};
