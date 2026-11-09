import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { toDateString } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { currentPeriode, nextMonth, participantActivity, participantSelect, recapForSchool } from '../attendance/attendance.service.js';
import { recapAllWorkbook, recapWorkbook } from '../attendance/attendance.xlsx.js';
import { finishedForParticipant } from '../nurturings/nurturings.service.js';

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
  // periodeBerjalan dan periodePertama (periode tanggal masuk siswa paling awal) membatasi pilihan unduhan rekap absensi.
  const range = await periodRange(user);
  return {
    items: rows.map(toStudent),
    meta: { ...pageMeta(query, total), statusCounts, periodeBerjalan: await currentPeriode(), periodePertama: range?.pertama ?? null },
  };
}

export async function activity(id, query, user) {
  const row = await prisma.participant.findFirst({ where: { id, ...scope(user), status: { in: VISIBLE } }, select: participantSelect });
  if (!row) throw new AppError('Siswa tidak ditemukan.', 404, 'NOT_FOUND');
  // Riwayat nurturing yang selesai ikut tampil ke instansi (review klien butir 6), tanpa kronologi pelapor. Surat tentang
  // siswa ini (perpanjangan, keterangan PKL, pengembalian) tampil setelah dikirim, supaya instansi tidak hanya bergantung
  // pada email.
  const surat = await prisma.letter.findMany({
    where: { participantId: id, schoolId: user.schoolId, deliveries: { some: {} } },
    select: { id: true, type: true, nomor: true, tanggal: true, file: { select: { id: true, originalName: true } } },
    orderBy: [{ tanggal: 'desc' }, { id: 'desc' }],
  });
  return {
    ...await participantActivity(row, query), nurturing: await finishedForParticipant(id),
    surat: surat.map((s) => ({ ...s, tanggal: toDateString(s.tanggal) })),
  };
}

// Periode cut-off yang pernah berisi siswa instansi ini: dari tanggal masuk paling awal sampai periode berjalan (atau
// periode tanggal selesai paling akhir bila semua siswa sudah selesai).
async function periodRange(user) {
  const where = { ...scope(user), status: { in: VISIBLE } };
  const [first, last] = await Promise.all([
    prisma.participant.findFirst({ where, orderBy: { tanggalMasuk: 'asc' }, select: { tanggalMasuk: true } }),
    prisma.participant.findFirst({ where, orderBy: { tanggalSelesai: 'desc' }, select: { tanggalSelesai: true } }),
  ]);
  if (!first) return null;
  const berjalan = await currentPeriode();
  const akhir = await currentPeriode(toDateString(last.tanggalSelesai));
  return { pertama: await currentPeriode(toDateString(first.tanggalMasuk)), terakhir: akhir < berjalan ? akhir : berjalan };
}

// Paling banyak tiga tahun dalam satu berkas, supaya unduhan tetap ringan.
const MAX_PERIODS = 36;

// Rekap absensi untuk semua siswa instansi ini, sebagai berkas Excel: satu periode cut-off, atau `semua` periode
// (sheet Ringkasan lalu satu sheet per periode, urut naik). Periode tanpa siswa dilewati.
export async function recapFile(query, user) {
  const school = await prisma.school.findUnique({ where: { id: user.schoolId }, select: { name: true } });
  if (query.periode !== 'semua') {
    const recap = await recapForSchool(user.schoolId, query.periode);
    return { periode: recap.periode, buffer: await recapWorkbook({ instansi: school.name, ...recap }) };
  }
  const range = await periodRange(user);
  if (!range) throw new AppError('Belum ada siswa yang PKL, jadi belum ada absensi untuk diunduh.', 404, 'NOT_FOUND');
  const recaps = [];
  for (let p = range.pertama, n = 0; p <= range.terakhir && n < MAX_PERIODS; p = nextMonth(p), n += 1) {
    try {
      recaps.push(await recapForSchool(user.schoolId, p));
    } catch (error) {
      if (error.code !== 'NOT_FOUND') throw error;
    }
  }
  if (!recaps.length) throw new AppError('Belum ada siswa yang PKL, jadi belum ada absensi untuk diunduh.', 404, 'NOT_FOUND');
  return { periode: 'semua', buffer: await recapAllWorkbook({ instansi: school.name, recaps }) };
}
