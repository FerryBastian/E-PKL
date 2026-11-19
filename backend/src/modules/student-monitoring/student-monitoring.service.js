import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { toDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { currentPeriode, nextMonth, participantActivity, participantSelect, recapForSchool } from '../attendance/attendance.service.js';
import { recapAllWorkbook, recapWorkbook } from '../attendance/attendance.xlsx.js';
import { finishedForParticipant } from '../nurturings/nurturings.service.js';

// Monitoring siswa untuk akun instansi (keputusan pengguna 2026-11-02): siswa instansi itu yang sedang atau sudah PKL,
// beserta absensi, izin, lost time, dan penilaian dari DBIS. Data DBIS dibaca saat dibuka dan tidak disimpan.
// Sejak 2026-11-12 siswa yang berhenti lebih awal (dikembalikan atau mengundurkan diri) ikut tampil sebagai riwayat,
// dengan cara berhentinya (`berakhir`: tanggal, jenis pengembalian, kategori pelanggaran) tanpa alasan bebas dari HRD.
const ENDED = ['dikembalikan', 'mengundurkan_diri'];
const VISIBLE = ['aktif', 'selesai', ...ENDED];
const GROUPS = { aktif: ['aktif'], selesai: ['selesai'], berhenti: ENDED, semua: VISIBLE };
const select = {
  id: true, kodePeserta: true, nama: true, status: true, tanggalMasuk: true, tanggalSelesai: true,
  division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
};
const toStudent = (row) => ({ ...row, tanggalMasuk: toDateString(row.tanggalMasuk), tanggalSelesai: toDateString(row.tanggalSelesai) });
const scope = (user) => ({ schoolId: user.schoolId ?? -1 });

// Cara berhenti dari audit log status terakhir: jenis (ditarik_instansi, pelanggaran, dikeluarkan) dan kategori.
async function endings(rows) {
  const ended = rows.filter((r) => ENDED.includes(r.status));
  if (!ended.length) return new Map();
  const logs = await prisma.auditLog.findMany({
    where: { entity: 'participants', action: 'status', entityId: { in: ended.map((r) => r.id) } },
    orderBy: { createdAt: 'desc' }, select: { entityId: true, newValue: true, createdAt: true },
  });
  const map = new Map();
  for (const r of ended) {
    const log = logs.find((l) => l.entityId === r.id && l.newValue?.status === r.status);
    map.set(r.id, {
      tanggal: log ? today(log.createdAt) : null, jenis: log?.newValue?.jenis ?? null, kategori: log?.newValue?.kategori ?? null,
    });
  }
  return map;
}
const withEnding = (map) => (row) => ({ ...row, berakhir: map.get(row.id) ?? null });

export async function list(query, user) {
  const where = { ...scope(user), status: { in: GROUPS[query.status] } };
  if (query.search) where.OR = [{ nama: { contains: query.search, mode: 'insensitive' } }, { kodePeserta: { contains: query.search, mode: 'insensitive' } }];
  const [rows, total, counts] = await prisma.$transaction([
    prisma.participant.findMany({ where, ...toPrismaPage(query), select }),
    prisma.participant.count({ where }),
    prisma.participant.groupBy({ by: ['status'], where: { ...scope(user), status: { in: VISIBLE } }, _count: true, orderBy: { status: 'asc' } }),
  ]);
  const count = (statuses) => statuses.reduce((sum, s) => sum + (counts.find((c) => c.status === s)?._count ?? 0), 0);
  const statusCounts = Object.fromEntries(Object.entries(GROUPS).map(([key, statuses]) => [key, count(statuses)]));
  // periodeBerjalan dan periodePertama (periode tanggal masuk siswa paling awal) membatasi pilihan unduhan rekap absensi.
  const range = await periodRange(user);
  return {
    items: rows.map(toStudent).map(withEnding(await endings(rows))),
    // periodeTerakhir (2026-11-19): periode terakhir yang masih punya siswa; bulan sesudahnya tidak ditawarkan karena unduhannya kosong.
    meta: {
      ...pageMeta(query, total), statusCounts, periodeBerjalan: range?.berjalan ?? await currentPeriodeOf(), periodePertama: range?.pertama ?? null,
      periodeTerakhir: range?.terakhir ?? null,
    },
  };
}

export async function activity(id, query, user) {
  const row = await prisma.participant.findFirst({ where: { id, ...scope(user), status: { in: VISIBLE } }, select: participantSelect });
  if (!row) throw new AppError('Siswa tidak ditemukan.', 404, 'NOT_FOUND');
  const berakhir = (await endings([row])).get(row.id) ?? null;
  // Riwayat nurturing yang selesai ikut tampil ke instansi (review klien butir 6), tanpa kronologi pelapor. Surat tentang
  // siswa ini (perpanjangan, keterangan PKL, pengembalian) tampil setelah dikirim, supaya instansi tidak hanya bergantung
  // pada email.
  const surat = await prisma.letter.findMany({
    where: { participantId: id, schoolId: user.schoolId, deliveries: { some: {} } },
    select: { id: true, type: true, nomor: true, tanggal: true, file: { select: { id: true, originalName: true } } },
    orderBy: [{ tanggal: 'desc' }, { id: 'desc' }],
  });
  const result = await participantActivity(row, query, { until: berakhir?.tanggal });
  return {
    ...result, student: { ...result.student, berakhir }, nurturing: await finishedForParticipant(id),
    surat: surat.map((s) => ({ ...s, tanggal: toDateString(s.tanggal) })),
  };
}

// Periode cut-off yang pernah berisi siswa instansi ini: dari tanggal masuk paling awal sampai periode berjalan (atau
// periode tanggal selesai paling akhir bila semua siswa sudah selesai). Tanggal cut-off berbeda per perusahaan
// (2026-11-16), jadi dihitung per perusahaan siswanya lalu digabung: periode paling awal dan paling akhir.
const activeCompanyIds = async () => (await prisma.company.findMany({ where: { isActive: true }, select: { id: true }, orderBy: { id: 'asc' } })).map((c) => c.id);
const latest = (list) => list.reduce((a, b) => (b > a ? b : a));
const earliest = (list) => list.reduce((a, b) => (b < a ? b : a));
async function currentPeriodeOf() {
  return latest(await Promise.all((await activeCompanyIds()).map((id) => currentPeriode(undefined, id))));
}
async function periodRange(user) {
  const ranges = [];
  for (const companyId of await activeCompanyIds()) {
    const where = { ...scope(user), status: { in: VISIBLE }, companyId };
    const [first, last] = await Promise.all([
      prisma.participant.findFirst({ where, orderBy: { tanggalMasuk: 'asc' }, select: { tanggalMasuk: true } }),
      prisma.participant.findFirst({ where, orderBy: { tanggalSelesai: 'desc' }, select: { tanggalSelesai: true } }),
    ]);
    if (!first) continue;
    const berjalan = await currentPeriode(undefined, companyId);
    const akhir = await currentPeriode(toDateString(last.tanggalSelesai), companyId);
    ranges.push({ pertama: await currentPeriode(toDateString(first.tanggalMasuk), companyId), terakhir: akhir < berjalan ? akhir : berjalan, berjalan });
  }
  if (!ranges.length) return null;
  return { pertama: earliest(ranges.map((r) => r.pertama)), terakhir: latest(ranges.map((r) => r.terakhir)), berjalan: latest(ranges.map((r) => r.berjalan)) };
}

// Paling banyak tiga tahun dalam satu berkas, supaya unduhan tetap ringan.
const MAX_PERIODS = 36;

// Rekap absensi untuk semua siswa instansi ini, sebagai berkas Excel: satu periode cut-off, atau `semua` periode
// (sheet Ringkasan lalu satu sheet per periode, urut naik). Periode tanpa siswa dilewati.
export async function recapFile(query, user) {
  const school = await prisma.school.findUnique({ where: { id: user.schoolId }, select: { name: true } });
  if (query.periode !== 'semua') {
    const recaps = await recapForSchool(user.schoolId, query.periode);
    return { periode: query.periode ?? latest(recaps.map((r) => r.periode)), buffer: await recapWorkbook({ instansi: school.name, recaps }) };
  }
  const range = await periodRange(user);
  if (!range) throw new AppError('Belum ada siswa yang PKL, jadi belum ada absensi untuk diunduh.', 404, 'NOT_FOUND');
  const recaps = [];
  for (let p = range.pertama, n = 0; p <= range.terakhir && n < MAX_PERIODS; p = nextMonth(p), n += 1) {
    try {
      recaps.push(...await recapForSchool(user.schoolId, p));
    } catch (error) {
      if (error.code !== 'NOT_FOUND') throw error;
    }
  }
  if (!recaps.length) throw new AppError('Belum ada siswa yang PKL, jadi belum ada absensi untuk diunduh.', 404, 'NOT_FOUND');
  return { periode: 'semua', buffer: await recapAllWorkbook({ instansi: school.name, recaps }) };
}
