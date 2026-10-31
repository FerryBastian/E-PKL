import { prisma } from '../../config/prisma.js';
import { fromDateString, toDateString } from '../../utils/dates.js';

const name = { select: { id: true, name: true } };

// Jumlah per status, termasuk status yang belum punya baris (nilai 0), dalam urutan enum.
const countBy = async (model, statuses, where = {}) => {
  const rows = await prisma[model].groupBy({ by: ['status'], where, _count: { _all: true } });
  const counts = new Map(rows.map((r) => [r.status, r._count._all]));
  return statuses.map((status) => ({ status, total: counts.get(status) ?? 0 }));
};
export const requestsByStatus = (statuses) => countBy('placementRequest', statuses);
export const applicantsByStatus = (statuses) => countBy('applicationStudent', statuses);
export const participantsByStatus = (statuses) => countBy('participant', statuses, { deletedAt: null });

export const findOpenRequests = async (take) => {
  const where = { status: 'dibuka' };
  const [rows, total, sum] = await prisma.$transaction([
    prisma.placementRequest.findMany({
      where, take, orderBy: [{ batasPendaftaran: 'asc' }, { id: 'asc' }],
      select: { id: true, nomor: true, jumlah: true, batasPendaftaran: true, division: name, workshop: name },
    }),
    prisma.placementRequest.count({ where }),
    prisma.placementRequest.aggregate({ where, _sum: { jumlah: true } }),
  ]);
  return { rows: rows.map((r) => ({ ...r, batasPendaftaran: toDateString(r.batasPendaftaran) })), total, jumlah: sum._sum.jumlah ?? 0 };
};

// Terisi dihitung sama dengan portal kuota: semua peserta dari pengajuan itu (asumsi instruksi 7.1).
export const countFilledOpen = async () => prisma.participant.count({ where: { request: { status: 'dibuka' } } });

export const findEndingBetween = async (from, to, take) => {
  const where = { deletedAt: null, status: { in: ['siap_mulai', 'aktif'] }, tanggalSelesai: { gte: fromDateString(from), lte: fromDateString(to) } };
  const [rows, total] = await prisma.$transaction([
    prisma.participant.findMany({
      where, take, orderBy: [{ tanggalSelesai: 'asc' }, { id: 'asc' }],
      select: { id: true, kodePeserta: true, nama: true, tanggalSelesai: true, division: name, workshop: name, school: name },
    }),
    prisma.participant.count({ where }),
  ]);
  return { rows: rows.map((r) => ({ ...r, tanggalSelesai: toDateString(r.tanggalSelesai) })), total };
};

// Kelengkapan dokumen peserta yang masih menunggu data: belum unggah dokumen wajib, menunggu verifikasi, dan ditolak.
export const documentCompleteness = async (requiredTypes) => {
  const waiting = { deletedAt: null, status: 'menunggu_data' };
  const [menungguData, belumUnggah, menungguVerifikasi, ditolak] = await prisma.$transaction([
    prisma.participant.count({ where: waiting }),
    prisma.participant.count({ where: { ...waiting, OR: requiredTypes.map((type) => ({ documents: { none: { type } } })) } }),
    prisma.participant.count({ where: { deletedAt: null, documents: { some: { status: 'diunggah' } } } }),
    prisma.participant.count({ where: { ...waiting, documents: { some: { status: 'ditolak' } } } }),
  ]);
  return { menungguData, belumUnggah: requiredTypes.length ? belumUnggah : 0, menungguVerifikasi, ditolak };
};

export const notificationSummary = async (take) => {
  const [gagal, tertunda, rows] = await prisma.$transaction([
    prisma.notificationOutbox.count({ where: { status: 'failed' } }),
    prisma.notificationOutbox.count({ where: { status: 'pending' } }),
    prisma.notificationOutbox.findMany({
      where: { status: 'failed' }, take, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, channel: true, recipient: true, subject: true, lastError: true, attempts: true, updatedAt: true },
    }),
  ]);
  return { gagal, tertunda, rows };
};
