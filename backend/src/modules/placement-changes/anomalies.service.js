import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { addDays, fromDateString, toDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { unitPicsWhere } from '../../utils/unit-scope.js';
import * as audit from '../audit/audit.service.js';
import * as dbis from '../dbis/dbis.service.js';
import * as inbox from '../notifications/inbox.service.js';
import * as settings from '../references/settings.service.js';
import * as users from '../users/users.repository.js';

// Anomali penempatan (permintaan klien 2026-11-20): peserta sudah dirolling di lapangan tetapi belum dicatat di E-PKL.
// Job harian membandingkan lokasi absen DBIS beberapa minggu terakhir dengan workshop penempatan peserta. Bila peserta
// absen di lokasi lain sekian hari kerja berturut-turut (pengaturan anomali_lokasi_hari) sampai hari absen terakhirnya,
// muncul temuan untuk HRD, dan PIC penempatan asal diberi tahu. HRD menindaklanjutinya dengan rolling koreksi atau
// mengabaikannya dengan alasan. Temuan selesai sendiri bila peserta kembali absen di penempatannya.
// Keterbatasan: lokasi absen hanya membedakan tempat fisik, jadi pindah divisi di workshop yang sama tidak terdeteksi.
const WINDOW_DAYS = 21;
const placeName = (division, workshop) => [division?.name, workshop?.name].filter(Boolean).join(', ');
const sameLocation = (lokasi, workshop) => Boolean(workshop) && (
  (lokasi.id && workshop.dbisId && String(lokasi.id) === String(workshop.dbisId)) || lokasi.nama.toLowerCase() === workshop.name.toLowerCase()
);

// Deretan hari absen terbaru di lokasi yang sama, yang bukan workshop penempatan dan bukan perbantuan yang disetujui.
// `rows`: absensi DBIS; hanya baris berlokasi yang dihitung. `cover`: perbantuan [{ mulai, selesai, workshop }].
// Mengembalikan { hari, sejak, terakhir, lokasi } bila ada deretan, atau { kembali: true } bila hari absen terbaru justru
// di penempatannya.
export function findStreak(workshop, rows, cover = []) {
  const located = rows.filter((r) => r.lokasi).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  if (!located.length) return null;
  if (sameLocation(located[0].lokasi, workshop)) return { kembali: true };
  const covered = (row) => cover.some((c) => row.tanggal >= c.mulai && row.tanggal <= c.selesai && sameLocation(row.lokasi, c.workshop));
  let streak = null;
  for (const row of located) {
    if (sameLocation(row.lokasi, workshop) || covered(row)) break;
    if (streak && row.lokasi.nama.toLowerCase() !== streak.lokasi.nama.toLowerCase()) break;
    streak = streak ? { ...streak, hari: streak.hari + 1, sejak: row.tanggal } : { hari: 1, sejak: row.tanggal, terakhir: row.tanggal, lokasi: row.lokasi };
  }
  return streak;
}

const participantSelect = {
  id: true, kodePeserta: true, nama: true, tanggalMasuk: true, tanggalSelesai: true, divisionId: true, workshopId: true,
  division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true, dbisId: true } },
};

// Dipanggil job harian per perusahaan. Tanpa data absensi dari DBIS (mode manual) tidak ada yang diperiksa.
export async function detectPlacementAnomalies(date = today()) {
  if (!dbis.supportsActivity()) return { diperiksa: 0, baru: 0, selesai: 0 };
  const threshold = await settings.get('anomali_lokasi_hari');
  const from = addDays(date, -WINDOW_DAYS);
  const participants = await prisma.participant.findMany({ where: { deletedAt: null, status: 'aktif', workshopId: { not: null } }, select: participantSelect });
  const result = { diperiksa: 0, baru: 0, selesai: 0 };
  for (const raw of participants) {
    const p = { ...raw, tanggalMasuk: toDateString(raw.tanggalMasuk), tanggalSelesai: toDateString(raw.tanggalSelesai) };
    let activity;
    try {
      activity = await dbis.fetchActivity(p, { from: p.tanggalMasuk > from ? p.tanggalMasuk : from, to: date, today: date });
    } catch {
      continue;
    }
    result.diperiksa += 1;
    const helps = await prisma.placementChange.findMany({
      where: { participantId: p.id, jenis: 'perbantuan', status: 'disetujui', tanggalMulai: { lte: fromDateString(date) }, tanggalSelesai: { gte: fromDateString(from) } },
      select: { tanggalMulai: true, tanggalSelesai: true, toWorkshop: { select: { name: true, dbisId: true } } },
    });
    const cover = helps.filter((h) => h.toWorkshop).map((h) => ({ mulai: toDateString(h.tanggalMulai), selesai: toDateString(h.tanggalSelesai), workshop: h.toWorkshop }));
    const streak = findStreak(p.workshop, activity.attendance, cover);
    const open = await prisma.placementAnomaly.findFirst({ where: { participantId: p.id, status: 'terbuka' } });
    if (streak?.hari >= threshold) {
      const data = {
        penempatan: placeName(p.division, p.workshop), lokasiNama: streak.lokasi.nama, lokasiDbisId: streak.lokasi.id ?? null,
        sejak: fromDateString(streak.sejak), terakhir: fromDateString(streak.terakhir), hari: streak.hari,
      };
      if (open) {
        await prisma.placementAnomaly.update({ where: { id: open.id }, data });
        continue;
      }
      // Deretan yang sama (lokasi dan hari pertama sama) yang sudah diabaikan HRD tidak dimunculkan lagi.
      const dismissed = await prisma.placementAnomaly.count({
        where: { participantId: p.id, status: 'diabaikan', sejak: data.sejak, lokasiNama: { equals: data.lokasiNama, mode: 'insensitive' } },
      });
      if (dismissed) continue;
      await prisma.$transaction(async (tx) => {
        const created = await tx.placementAnomaly.create({ data: { participantId: p.id, ...data } });
        await audit.log(tx, { entity: 'placement_anomalies', entityId: created.id, action: 'terdeteksi', newValue: { participantId: p.id, lokasi: streak.lokasi.nama, sejak: streak.sejak, hari: streak.hari } });
        const recipients = [...await users.findActiveByRole('hrd', tx), ...await tx.user.findMany({ where: unitPicsWhere(p.divisionId, p.workshopId), select: { id: true } })];
        await inbox.notify(tx, {
          recipients, jenis: 'anomali-penempatan', judul: `${p.nama} absen di ${streak.lokasi.nama}`,
          isi: `Sejak ${inbox.tanggal(streak.sejak)} (${streak.hari} hari kerja) absen di ${streak.lokasi.nama}, padahal tercatat di ${data.penempatan}. Bila sudah dirolling, HRD mencatat rolling koreksi.`,
          tautan: '/rolling?tab=anomali', relatedType: 'placement_anomaly', relatedId: created.id,
        });
      });
      result.baru += 1;
    } else if (open && streak?.kembali) {
      await prisma.placementAnomaly.update({ where: { id: open.id }, data: { status: 'selesai', resolvedAt: new Date() } });
      result.selesai += 1;
    }
  }
  return result;
}

const include = { participant: { select: participantSelect }, resolver: { select: { id: true, name: true } }, placementChange: { select: { id: true, tanggalMulai: true } } };
const toAnomaly = (row) => ({
  ...row,
  sejak: toDateString(row.sejak), terakhir: toDateString(row.terakhir),
  participant: { ...row.participant, tanggalMasuk: toDateString(row.participant.tanggalMasuk), tanggalSelesai: toDateString(row.participant.tanggalSelesai) },
  placementChange: row.placementChange && { ...row.placementChange, tanggalMulai: toDateString(row.placementChange.tanggalMulai) },
});

export async function list(query) {
  const where = { status: query.status, participant: { deletedAt: null } };
  const [rows, total] = await prisma.$transaction([
    prisma.placementAnomaly.findMany({ where, ...toPrismaPage(query), include }),
    prisma.placementAnomaly.count({ where }),
  ]);
  return { items: rows.map(toAnomaly), meta: pageMeta(query, total) };
}

// Mis. peserta hanya kunjungan atau pelatihan di lokasi itu. Deretan yang sama tidak dimunculkan lagi; deretan baru di
// kemudian hari (hari pertama berbeda) menjadi temuan baru.
export async function dismiss(id, { alasan }, user) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.placementAnomaly.findFirst({ where: { id } });
    if (!current) throw new AppError('Temuan tidak ditemukan.', 404, 'NOT_FOUND');
    if (current.status !== 'terbuka') throw new AppError('Temuan ini sudah ditindaklanjuti.', 409, 'INVALID_STATE');
    await tx.placementAnomaly.update({ where: { id }, data: { status: 'diabaikan', alasan, resolvedBy: user.id, resolvedAt: new Date() } });
    await audit.log(tx, { entity: 'placement_anomalies', entityId: id, action: 'abaikan', oldValue: { status: 'terbuka' }, newValue: { status: 'diabaikan' }, reason: alasan, userId: user.id });
    return toAnomaly(await tx.placementAnomaly.findUnique({ where: { id }, include }));
  });
}
