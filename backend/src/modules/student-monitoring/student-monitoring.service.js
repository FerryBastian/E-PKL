import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { toDateString } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { participantActivity, participantSelect } from '../attendance/attendance.service.js';

// Monitoring siswa untuk akun instansi (keputusan pengguna 2026-11-02): siswa instansi itu yang sedang atau sudah PKL,
// beserta absensi, izin, lost time, dan penilaian dari DBIS. Data DBIS dibaca saat dibuka dan tidak disimpan.
const VISIBLE = ['aktif', 'selesai'];
const select = {
  id: true, kodePeserta: true, nama: true, status: true, tanggalMasuk: true, tanggalSelesai: true,
  division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
};
const toStudent = (row) => ({ ...row, tanggalMasuk: toDateString(row.tanggalMasuk), tanggalSelesai: toDateString(row.tanggalSelesai) });
const scope = (user) => ({ schoolId: user.schoolId ?? -1 });

export async function list(query, user) {
  const where = { ...scope(user), status: query.status };
  if (query.search) where.OR = [{ nama: { contains: query.search, mode: 'insensitive' } }, { kodePeserta: { contains: query.search, mode: 'insensitive' } }];
  const [rows, total, counts] = await prisma.$transaction([
    prisma.participant.findMany({ where, ...toPrismaPage(query), select }),
    prisma.participant.count({ where }),
    prisma.participant.groupBy({ by: ['status'], where: { ...scope(user), status: { in: VISIBLE } }, _count: true, orderBy: { status: 'asc' } }),
  ]);
  const statusCounts = Object.fromEntries(VISIBLE.map((s) => [s, counts.find((c) => c.status === s)?._count ?? 0]));
  return { items: rows.map(toStudent), meta: { ...pageMeta(query, total), statusCounts } };
}

export async function activity(id, query, user) {
  const row = await prisma.participant.findFirst({ where: { id, ...scope(user), status: { in: VISIBLE } }, select: participantSelect });
  if (!row) throw new AppError('Siswa tidak ditemukan.', 404, 'NOT_FOUND');
  return participantActivity(row, query);
}
