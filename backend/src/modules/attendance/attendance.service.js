import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { addDays, daysBetween, fromDateString, toDateString, today } from '../../utils/dates.js';
import { pageMeta } from '../../utils/pagination.js';
import { decrypt } from '../../utils/crypto.js';
import { unitWhere } from '../../utils/unit-scope.js';
import { scheduleOf, scheduledMinutes, uangSaku } from '../../utils/worktime.js';
import * as audit from '../audit/audit.service.js';
import * as dbis from '../dbis/dbis.service.js';
import * as settings from '../references/settings.service.js';
import { allowanceWorkbook } from './attendance.xlsx.js';

// Absensi, izin, worktime, dan lost time dari DBIS (workflow bagian 8–10). Data dibaca saat dibuka dan tidak disimpan;
// HRD memvalidasi rekap per periode cut-off, dan hanya total per peserta yang disimpan sebagai acuan uang saku.
export const participantSelect = {
  id: true, kodePeserta: true, nama: true, status: true, tanggalMasuk: true, tanggalSelesai: true, divisionId: true,
  school: { select: { id: true, name: true } }, division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
  evaluation: { select: { status: true, aspek: true, nilaiAkhir: true, certificateNumber: true } },
};
export const toParticipant = (row) => ({ ...row, tanggalMasuk: toDateString(row.tanggalMasuk), tanggalSelesai: toDateString(row.tanggalSelesai) });

const monthOf = (date) => date.slice(0, 7);
export function nextMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}
function prevMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
const monthEnd = (month) => addDays(`${nextMonth(month)}-01`, -1);
const dayOf = (month, day) => {
  const last = Number(monthEnd(month).slice(8));
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`;
};

function summarize(attendance, worktimeMenit) {
  const count = (status) => attendance.filter((d) => d.status === status).length;
  const hariKerja = attendance.length;
  const masuk = count('hadir') + count('terlambat') + count('pulang_awal');
  const lostTimeMenit = attendance.reduce((sum, d) => sum + (d.lostTimeMenit ?? 0), 0);
  return {
    hariKerja, hadir: count('hadir'), terlambat: count('terlambat'), pulangAwal: count('pulang_awal'),
    izin: count('izin'), sakit: count('sakit'), kegiatanSekolah: count('kegiatan_sekolah'), cuti: count('cuti'), alfa: count('alfa'),
    worktimeMenit, lostTimeMenit, totalMenit: Math.max(0, worktimeMenit - lostTimeMenit),
    persentaseKehadiran: hariKerja ? Math.round((masuk / hariKerja) * 100) : null,
  };
}

// Aktivitas satu peserta per bulan kalender dalam periode PKL (Monitoring siswa instansi, dan detail untuk HRD/Divisi).
// `until`: tanggal PKL berhenti lebih awal (dikembalikan atau mengundurkan diri); bulan dan hari ke- tidak melewatinya.
export async function participantActivity(row, query, { until } = {}) {
  const student = toParticipant(row);
  const date = until && until < today() ? until : today();
  const last = monthOf(student.tanggalSelesai < date ? student.tanggalSelesai : date);
  const months = [];
  for (let m = monthOf(student.tanggalMasuk); m <= last; m = nextMonth(m)) months.push(m);
  const bulan = query.bulan ?? months.at(-1);
  if (!months.includes(bulan)) {
    throw new AppError('Bulan di luar periode PKL siswa ini.', 400, 'VALIDATION_ERROR', [{ field: 'bulan', message: 'Pilih bulan dalam periode PKL.' }]);
  }
  const from = `${bulan}-01` < student.tanggalMasuk ? student.tanggalMasuk : `${bulan}-01`;
  const to = [monthEnd(bulan), student.tanggalSelesai, date].sort()[0];
  const totalHari = daysBetween(student.tanggalMasuk, student.tanggalSelesai) + 1;
  const progress = { totalHari, hariKe: Math.max(0, Math.min(daysBetween(student.tanggalMasuk, date) + 1, totalHari)) };
  const { evaluation, ...rest } = student;
  // Nilai akhir dari E-PKL (diisi Divisi, diverifikasi HRD) hanya ditampilkan setelah sertifikat terbit.
  const nilaiAkhir = evaluation?.status === 'siap_diunduh' ? { aspek: evaluation.aspek, nilai: evaluation.nilaiAkhir, nomorSertifikat: evaluation.certificateNumber } : null;
  const base = { student: rest, progress, bulan, months, range: { from, to }, nilaiAkhir };

  if (!dbis.supportsActivity()) return { ...base, available: false };
  let data;
  try {
    data = await dbis.fetchActivity(student, { from, to, today: date });
  } catch {
    throw new AppError('Data dari DBIS sedang tidak dapat diambil. Coba lagi beberapa saat lagi.', 503, 'DBIS_UNAVAILABLE');
  }
  return {
    ...base, available: true, fetchedAt: new Date().toISOString(),
    summary: summarize(data.attendance, scheduledMinutes(from, to)), attendance: data.attendance, leaves: data.leaves, scores: data.scores,
  };
}

const isStaff = (user) => ['admin', 'hrd'].includes(user.role);
function scope(user) {
  if (user.role === 'divisi') return unitWhere(user);
  return {};
}

export async function activityForStaff(id, query, user) {
  const row = await prisma.participant.findFirst({ where: { id, deletedAt: null, status: { in: ['aktif', 'selesai'] }, ...scope(user) }, select: participantSelect });
  if (!row) throw new AppError('Peserta tidak ditemukan.', 404, 'NOT_FOUND');
  return participantActivity(row, query);
}

// Periode cut-off "YYYY-MM": tanggal cutoff_start_day bulan sebelumnya sampai cutoff_end_day bulan itu (bawaan 26–25).
// Tanggal cut-off berbeda per perusahaan (2026-11-16): `companyId` untuk alur tanpa perusahaan aktif (rekap instansi).
export async function cutoffRange(periode, companyId) {
  const opts = { companyId };
  const [start, end] = await Promise.all([settings.get('cutoff_start_day', prisma, opts), settings.get('cutoff_end_day', prisma, opts)]);
  return { dari: dayOf(prevMonth(periode), start), sampai: dayOf(periode, end) };
}
export async function currentPeriode(date = today(), companyId) {
  const end = await settings.get('cutoff_end_day', prisma, { companyId });
  return Number(date.slice(8)) > end ? nextMonth(monthOf(date)) : monthOf(date);
}

function overlapWhere(dari, sampai, user, query) {
  const where = {
    deletedAt: null, status: { in: ['aktif', 'selesai'] }, tanggalMasuk: { lte: fromDateString(sampai) }, tanggalSelesai: { gte: fromDateString(dari) }, ...scope(user),
  };
  if (query.divisionId && isStaff(user)) where.divisionId = query.divisionId;
  if (query.search) where.OR = [{ nama: { contains: query.search, mode: 'insensitive' } }, { kodePeserta: { contains: query.search, mode: 'insensitive' } }];
  return where;
}

// Satu baris rekap: kode absensi per tanggal periode, worktime terjadwal dalam periode PKL, lost time, dan total.
async function recapRow(row, dari, sampai, date) {
  const p = toParticipant(row);
  const start = p.tanggalMasuk > dari ? p.tanggalMasuk : dari;
  const end = p.tanggalSelesai < sampai ? p.tanggalSelesai : sampai;
  const upTo = end < date ? end : date;
  const attendance = upTo >= start ? (await dbis.fetchActivity(p, { from: start, to: upTo, today: date })).attendance : [];
  const byDate = new Map(attendance.map((a) => [a.tanggal, a.status]));
  const days = {};
  for (let d = dari; d <= sampai; d = addDays(d, 1)) {
    if (d < p.tanggalMasuk || d > p.tanggalSelesai) days[d] = 'luar';
    else if (!scheduleOf(d)) days[d] = 'libur';
    else days[d] = byDate.get(d) ?? (d > date ? 'belum' : 'kosong');
  }
  const worktimeMenit = scheduledMinutes(start, end);
  const lostTimeMenit = attendance.reduce((sum, a) => sum + (a.lostTimeMenit ?? 0), 0);
  delete p.evaluation;
  return { ...p, days, worktimeMenit, lostTimeMenit, totalMenit: Math.max(0, worktimeMenit - lostTimeMenit) };
}

// Dasar perhitungan uang saku satu periode: worktime terjadwal seluruh periode cut-off dan nominal maksimal di Pengaturan.
async function allowanceRule(dari, sampai) {
  return { maksimal: await settings.get('uang_saku_maksimal'), worktimePeriodeMenit: scheduledMinutes(dari, sampai) };
}

export async function recap(query, user) {
  const periode = query.periode ?? await currentPeriode();
  const { dari, sampai } = await cutoffRange(periode);
  const dates = [];
  for (let d = dari; d <= sampai; d = addDays(d, 1)) dates.push(d);
  const where = overlapWhere(dari, sampai, user, query);
  const [rows, total, validation] = await Promise.all([
    prisma.participant.findMany({ where, select: participantSelect, orderBy: { nama: 'asc' }, skip: (query.page - 1) * query.limit, take: query.limit }),
    prisma.participant.count({ where }),
    prisma.worktimeValidation.findUnique({ where: { companyId_periode: { companyId: user.companyId, periode } }, include: { validator: { select: { id: true, name: true } } } }),
  ]);
  const base = {
    periode, dari, sampai, dates,
    validation: validation ? { validatedAt: validation.validatedAt, validator: validation.validator } : null,
    bisaDivalidasi: sampai < today(),
  };
  if (!dbis.supportsActivity()) return { ...base, available: false, items: rows.map((r) => toParticipant(r)), meta: pageMeta(query, total) };
  const date = today();
  try {
    const items = await Promise.all(rows.map((r) => recapRow(r, dari, sampai, date)));
    // Nominal uang saku hanya untuk HRD dan admin (keputusan pengguna); Divisi tetap melihat worktime dan lost time.
    if (!['admin', 'hrd'].includes(user.role)) return { ...base, available: true, items, meta: pageMeta(query, total) };
    const aturan = await allowanceRule(dari, sampai);
    // Pilihan di surat pernyataan hanya keterangan (keputusan pengguna); nominal tetap dari worktime.
    const pilihan = new Map((await prisma.participant.findMany({ where: { id: { in: items.map((r) => r.id) } }, select: { id: true, butuhUangSaku: true } }))
      .map((p) => [p.id, p.butuhUangSaku]));
    return {
      ...base, available: true, uangSaku: aturan,
      items: items.map((r) => ({ ...r, uangSaku: uangSaku(r.totalMenit, aturan.worktimePeriodeMenit, aturan.maksimal), butuhUangSaku: pilihan.get(r.id) ?? null })),
      meta: pageMeta(query, total),
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Data dari DBIS sedang tidak dapat diambil. Coba lagi beberapa saat lagi.', 503, 'DBIS_UNAVAILABLE');
  }
}

// Rekap satu periode untuk semua siswa satu instansi (unduhan Excel di Monitoring siswa). Tanpa halaman, karena
// berkasnya memuat semua siswa yang PKL pada periode itu. Dipisah per perusahaan (keputusan pengguna 2026-11-16): tanggal
// cut-off berbeda per perusahaan, jadi "periode November" punya rentang sendiri di DTECH dan BMI. Akun instansi tidak
// punya perusahaan aktif, jadi setiap perusahaan dibaca dengan id-nya sendiri. Perusahaan tanpa siswa dilewati.
export async function recapForSchool(schoolId, periode) {
  if (!dbis.supportsActivity()) throw new AppError('Data absensi belum tersambung ke DBIS, jadi rekap belum bisa diunduh.', 409, 'DBIS_NOT_CONNECTED');
  const date = today();
  const recaps = [];
  for (const company of await prisma.company.findMany({ where: { isActive: true }, orderBy: { id: 'asc' }, select: { id: true, nama: true, namaSingkat: true } })) {
    const chosen = periode ?? await currentPeriode(date, company.id);
    const { dari, sampai } = await cutoffRange(chosen, company.id);
    const rows = await prisma.participant.findMany({
      where: { ...overlapWhere(dari, sampai, { role: 'pemohon' }, {}), schoolId: schoolId ?? -1, companyId: company.id }, select: participantSelect, orderBy: { nama: 'asc' },
    });
    if (!rows.length) continue;
    try {
      recaps.push({ company: { nama: company.nama, namaSingkat: company.namaSingkat }, periode: chosen, dari, sampai, items: await Promise.all(rows.map((r) => recapRow(r, dari, sampai, date))) });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError('Data dari DBIS sedang tidak dapat diambil. Coba lagi beberapa saat lagi.', 503, 'DBIS_UNAVAILABLE');
    }
  }
  if (!recaps.length) throw new AppError('Tidak ada siswa yang PKL pada periode ini.', 404, 'NOT_FOUND');
  return recaps;
}

// Antrean beranda HRD: periode cut-off yang sudah berakhir (tiga terakhir), punya peserta, dan belum divalidasi.
export async function pendingValidations(user) {
  const current = await currentPeriode();
  const items = [];
  for (let k = 1; k <= 3; k += 1) {
    let periode = current;
    for (let i = 0; i < k; i += 1) periode = prevMonth(periode);
    const { dari, sampai } = await cutoffRange(periode);
    const [peserta, validated] = await Promise.all([
      prisma.participant.count({ where: overlapWhere(dari, sampai, user, {}) }),
      prisma.worktimeValidation.count({ where: { periode } }),
    ]);
    if (peserta && !validated) items.push({ id: periode, periode, dari, sampai, peserta });
  }
  return { items, total: items.length };
}

// Ringkasan absensi untuk dashboard Monitoring: periode cut-off berjalan, periode berakhir yang belum divalidasi, dan
// validasi terakhir. Hanya hitungan dari tabel peserta dan validasi; data DBIS per peserta tidak diambil supaya ringan.
export async function monitoringSummary(user) {
  const periode = await currentPeriode();
  const { dari, sampai } = await cutoffRange(periode);
  const [peserta, pending, last] = await Promise.all([
    prisma.participant.count({ where: overlapWhere(dari, sampai, user, {}) }),
    pendingValidations(user),
    prisma.worktimeValidation.findFirst({ orderBy: [{ periode: 'desc' }, { id: 'desc' }], select: { periode: true, validatedAt: true } }),
  ]);
  return {
    periodeBerjalan: { periode, dari, sampai, peserta },
    belumDivalidasi: pending,
    terakhirDivalidasi: last ? { periode: last.periode, validatedAt: last.validatedAt.toISOString() } : null,
  };
}

// HRD memvalidasi rekap satu periode yang sudah berakhir: total semua peserta disimpan (boleh divalidasi ulang).
export async function validatePeriode(periode, user) {
  const { dari, sampai } = await cutoffRange(periode);
  const date = today();
  if (sampai >= date) throw new AppError('Periode ini belum berakhir. Rekap bisa divalidasi setelah tanggal cut-off.', 409, 'INVALID_STATE');
  if (!dbis.supportsActivity()) throw new AppError('Data absensi belum tersambung ke DBIS.', 409, 'INVALID_STATE');
  const rows = await prisma.participant.findMany({ where: overlapWhere(dari, sampai, user, {}), select: participantSelect, orderBy: { nama: 'asc' } });
  let items;
  try {
    items = await Promise.all(rows.map((r) => recapRow(r, dari, sampai, date)));
  } catch {
    throw new AppError('Data dari DBIS sedang tidak dapat diambil. Coba lagi beberapa saat lagi.', 503, 'DBIS_UNAVAILABLE');
  }
  // Uang saku ikut disimpan bersama dasar hitungnya, supaya berkas Tutup Buku tidak berubah bila Pengaturan diganti nanti.
  const { maksimal, worktimePeriodeMenit } = await allowanceRule(dari, sampai);
  const totals = items.map((r) => ({
    participantId: r.id, kodePeserta: r.kodePeserta, nama: r.nama, worktimeMenit: r.worktimeMenit, lostTimeMenit: r.lostTimeMenit, totalMenit: r.totalMenit,
    worktimePeriodeMenit, uangSakuMaksimal: maksimal, uangSaku: uangSaku(r.totalMenit, worktimePeriodeMenit, maksimal),
  }));
  return prisma.$transaction(async (tx) => {
    const key = { companyId_periode: { companyId: user.companyId, periode } };
    const before = await tx.worktimeValidation.findUnique({ where: key });
    const data = { dari: fromDateString(dari), sampai: fromDateString(sampai), totals, validatedBy: user.id, validatedAt: new Date() };
    const saved = await tx.worktimeValidation.upsert({ where: key, create: { periode, ...data }, update: data });
    await audit.log(tx, {
      entity: 'worktime_validations', entityId: saved.id, action: before ? 'validasi_ulang' : 'validate',
      newValue: {
        periode, peserta: totals.length, totalMenit: totals.reduce((s, t) => s + t.totalMenit, 0),
        uangSakuMaksimal: maksimal, totalUangSaku: Math.round(totals.reduce((s, t) => s + t.uangSaku * 100, 0)) / 100,
      },
      userId: user.id,
    });
    return { periode, dari, sampai, peserta: totals.length, validatedAt: saved.validatedAt };
  });
}

// Berkas Excel uang saku satu periode yang sudah divalidasi, untuk diinput ke Tutup Buku DBIS (review klien butir 16).
// Nominal diambil dari hasil validasi; validasi lama yang belum menyimpan uang saku dihitung dari total tersimpan dan
// Pengaturan saat ini. Berkas memuat rekening lengkap, jadi setiap unduhan tercatat di audit log.
export async function allowanceFile(periode, user) {
  const validation = await prisma.worktimeValidation.findUnique({
    where: { companyId_periode: { companyId: user.companyId, periode } }, include: { validator: { select: { name: true } } },
  });
  if (!validation) throw new AppError('Rekap periode ini belum divalidasi. Validasi dulu supaya uang saku tersimpan.', 409, 'INVALID_STATE');
  const dari = toDateString(validation.dari);
  const sampai = toDateString(validation.sampai);
  const aturan = await allowanceRule(dari, sampai);
  const totals = validation.totals.map((t) => {
    const worktimePeriodeMenit = t.worktimePeriodeMenit ?? aturan.worktimePeriodeMenit;
    const maksimal = t.uangSakuMaksimal ?? aturan.maksimal;
    return { ...t, worktimePeriodeMenit, uangSakuMaksimal: maksimal, uangSaku: t.uangSaku ?? uangSaku(t.totalMenit, worktimePeriodeMenit, maksimal) };
  });
  const participants = new Map((await prisma.participant.findMany({
    where: { id: { in: totals.map((t) => t.participantId) } },
    select: {
      id: true, bankName: true, noRekening: true, namaPemilikRekening: true, butuhUangSaku: true,
      school: { select: { name: true } }, division: { select: { name: true } }, workshop: { select: { name: true } },
    },
  })).map((p) => [p.id, p]));
  const rows = totals.map((t) => {
    const p = participants.get(t.participantId);
    return {
      ...t, sekolah: p?.school?.name ?? null, penempatan: [p?.division?.name, p?.workshop?.name].filter(Boolean).join(', ') || null,
      bankName: p?.bankName ?? null, noRekening: p ? decrypt(p.noRekening) : null, namaPemilikRekening: p?.namaPemilikRekening ?? null,
      butuhUangSaku: p?.butuhUangSaku ?? null,
    };
  });
  const company = await prisma.company.findUnique({ where: { id: user.companyId }, select: { namaSingkat: true } });
  const buffer = await allowanceWorkbook({
    perusahaan: company?.namaSingkat ?? '', periode, dari, sampai, rows,
    validator: validation.validator.name, validatedAt: validation.validatedAt,
  });
  await audit.log(prisma, {
    entity: 'worktime_validations', entityId: validation.id, action: 'unduh_uang_saku', newValue: { periode, peserta: rows.length }, userId: user.id,
  });
  return { periode, buffer };
}

