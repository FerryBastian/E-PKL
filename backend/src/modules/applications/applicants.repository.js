import { prisma } from '../../config/prisma.js';
import { fromDateString, toDateString } from '../../utils/dates.js';
import { toParticipant } from '../participants/participants.repository.js';

const requestSelect = {
  id: true, nomor: true, jumlah: true, status: true, periodeMulai: true, periodeSelesai: true, divisionId: true, workshopId: true,
  division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
};
const listInclude = {
  major: { select: { id: true, name: true } },
  application: {
    select: {
      id: true, noRegistrasi: true, source: true, submittedAt: true, contactName: true, contactEmail: true, contactPhone: true,
      school: { select: { id: true, name: true } }, request: { select: requestSelect },
    },
  },
  interviews: { orderBy: { scheduledAt: 'desc' }, take: 1, select: { id: true, scheduledAt: true, status: true } },
};
const detailInclude = {
  ...listInclude,
  application: { select: { ...listInclude.application.select, surat: { select: { id: true, originalName: true, size: true } } } },
  interviews: { orderBy: { scheduledAt: 'desc' }, include: { interviewer: { select: { id: true, name: true } } } },
  // Lamaran mahasiswa mandiri (2026-11-11): CV, KTM, transkrip, dan isian lamaran untuk HRD.
  studentDetail: {
    include: {
      cv: { select: { id: true, originalName: true, size: true } },
      ktm: { select: { id: true, originalName: true, size: true } },
      transkrip: { select: { id: true, originalName: true, size: true } },
    },
  },
  participant: {
    select: {
      id: true, kodePeserta: true, status: true, tanggalMasuk: true, tanggalSelesai: true,
      division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
    },
  },
};

const toApplicant = (row) => row && ({
  ...row,
  application: {
    ...row.application,
    request: { ...row.application.request, periodeMulai: toDateString(row.application.request.periodeMulai), periodeSelesai: toDateString(row.application.request.periodeSelesai) },
  },
  participant: row.participant ? toParticipant(row.participant) : row.participant,
  ...(row.studentDetail ? {
    studentDetail: {
      ...row.studentDetail, ipk: row.studentDetail.ipk === null ? null : Number(row.studentDetail.ipk),
      periodeMulai: toDateString(row.studentDetail.periodeMulai), periodeSelesai: toDateString(row.studentDetail.periodeSelesai),
    },
  } : {}),
});

export const findMany = async (where, page) => {
  const [rows, total] = await prisma.$transaction([
    prisma.applicationStudent.findMany({ where, ...page, include: listInclude }),
    prisma.applicationStudent.count({ where }),
  ]);
  return [rows.map(toApplicant), total];
};
// Baris minimal untuk mengelompokkan pelamar per kuota; hanya status, kuota, dan waktu pengajuan.
export const findGroupRows = (where) => prisma.applicationStudent.findMany({
  where, select: { status: true, application: { select: { requestId: true, submittedAt: true } } },
});
export const findRequests = async (ids) => (await prisma.placementRequest.findMany({ where: { id: { in: ids } }, select: requestSelect }))
  .map((r) => ({ ...r, periodeMulai: toDateString(r.periodeMulai), periodeSelesai: toDateString(r.periodeSelesai) }));
export const findNames = (ids) => prisma.applicationStudent.findMany({ where: { id: { in: ids } }, select: { id: true, nama: true } });
export const findById = async (id, db = prisma) => toApplicant(await db.applicationStudent.findUnique({ where: { id }, include: detailInclude }));
export const updateStatusIf = (id, from, data, db) => db.applicationStudent.updateMany({ where: { id, status: { in: from } }, data });

export const findInterview = (id, db = prisma) => db.interview.findUnique({ where: { id } });
export const createInterview = (data, db) => db.interview.create({ data });
export const updateInterview = (id, data, db) => db.interview.update({ where: { id }, data });
export const supersedeScheduled = (applicationStudentId, db) => db.interview.updateMany({
  where: { applicationStudentId, status: 'dijadwalkan' },
  data: { status: 'dijadwal_ulang' },
});

// Kunci baris pengajuan kebutuhan selama transaksi penerimaan (instruksi 7.1). Prisma Client tidak punya FOR UPDATE.
export const lockRequest = async (requestId, tx) => {
  const [row] = await tx.$queryRaw`SELECT id, jumlah, status::text AS status FROM placement_requests WHERE id = ${requestId} FOR UPDATE`;
  return row;
};

export const periodRange = (month) => {
  const [y, m] = month.split('-').map(Number);
  return { gte: fromDateString(`${month}-01`), lt: fromDateString(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`) };
};
