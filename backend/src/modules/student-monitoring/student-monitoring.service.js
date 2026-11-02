import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { addDays, daysBetween, toDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import * as dbis from '../dbis/dbis.service.js';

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

const monthOf = (date) => date.slice(0, 7);
function nextMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}
const monthEnd = (month) => addDays(`${nextMonth(month)}-01`, -1);
// Bulan yang sudah berjalan dalam periode PKL, dari bulan masuk sampai bulan terakhir yang sudah dilewati.
function monthsOf(student, date) {
  const last = monthOf(student.tanggalSelesai < date ? student.tanggalSelesai : date);
  const months = [];
  for (let m = monthOf(student.tanggalMasuk); m <= last; m = nextMonth(m)) months.push(m);
  return months;
}

function summarize(attendance) {
  const count = (status) => attendance.filter((d) => d.status === status).length;
  const hariKerja = attendance.length;
  const masuk = count('hadir') + count('terlambat');
  return {
    hariKerja, hadir: count('hadir'), terlambat: count('terlambat'), tidakHadir: count('tidak_hadir'),
    izin: count('izin'), sakit: count('sakit'), cuti: count('cuti'),
    lostTimeMenit: attendance.reduce((sum, d) => sum + (d.lostTimeMenit ?? 0), 0),
    persentaseKehadiran: hariKerja ? Math.round((masuk / hariKerja) * 100) : null,
  };
}

export async function activity(id, query, user) {
  const row = await prisma.participant.findFirst({ where: { id, ...scope(user), status: { in: VISIBLE } }, select });
  if (!row) throw new AppError('Siswa tidak ditemukan.', 404, 'NOT_FOUND');
  const student = toStudent(row);
  const date = today();
  const months = monthsOf(student, date);
  const bulan = query.bulan ?? months.at(-1);
  if (!months.includes(bulan)) {
    throw new AppError('Bulan di luar periode PKL siswa ini.', 400, 'VALIDATION_ERROR', [{ field: 'bulan', message: 'Pilih bulan dalam periode PKL.' }]);
  }
  const from = `${bulan}-01` < student.tanggalMasuk ? student.tanggalMasuk : `${bulan}-01`;
  const to = [monthEnd(bulan), student.tanggalSelesai, date].sort()[0];
  const progress = {
    totalHari: daysBetween(student.tanggalMasuk, student.tanggalSelesai) + 1,
    hariKe: Math.max(0, Math.min(daysBetween(student.tanggalMasuk, date) + 1, daysBetween(student.tanggalMasuk, student.tanggalSelesai) + 1)),
  };
  const base = { student, progress, bulan, months, range: { from, to } };

  if (!dbis.supportsActivity()) return { ...base, available: false };
  let data;
  try {
    data = await dbis.fetchActivity(student, { from, to, today: date });
  } catch {
    throw new AppError('Data dari DBIS sedang tidak dapat diambil. Coba lagi beberapa saat lagi.', 503, 'DBIS_UNAVAILABLE');
  }
  return {
    ...base, available: true, fetchedAt: new Date().toISOString(),
    summary: summarize(data.attendance), attendance: data.attendance, leaves: data.leaves, scores: data.scores,
  };
}
