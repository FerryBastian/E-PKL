import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { fromDateString, toDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { statusCounts } from '../../utils/status-counts.js';
import { inUnit, unitWhere } from '../../utils/unit-scope.js';
import * as audit from '../audit/audit.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as participants from '../participants/participants.service.js';
import * as participantRepository from '../participants/participants.repository.js';
import * as users from '../users/users.repository.js';

// Nurturing (keputusan pengguna 2026-11-09, review klien butir 6). Alur: Divisi atau HRD melaporkan pelanggaran peserta
// Aktif (dilaporkan), HRD memanggil siswa lewat email dan WhatsApp (dijadwalkan), lalu mencatat hasil: pembinaan, SP 1-3,
// atau dikembalikan, dengan catatan untuk instansi (selesai). SP-nya sendiri tetap diajukan di DBIS. HRD bisa membatalkan
// laporan yang belum selesai. Kronologi dari pelapor hanya untuk staf; instansi melihat tanggal, kategori, hasil, catatan.
const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const notFound = () => new AppError('Nurturing tidak ditemukan.', 404, 'NOT_FOUND');
const isStaff = (user) => user.role === 'admin' || user.role === 'hrd';
// Huruf kecil untuk di tengah kalimat ("terkait kedisiplinan"); TITLE untuk baris "Kategori:" seperti label di aplikasi.
export const CATEGORY_LABELS = { absensi: 'absensi', kedisiplinan: 'kedisiplinan', sikap_etika: 'sikap dan etika', k3: 'keselamatan kerja (K3)', lainnya: 'pelanggaran lain' };
const CATEGORY_TITLES = { absensi: 'Absensi', kedisiplinan: 'Kedisiplinan', sikap_etika: 'Sikap dan etika', k3: 'Keselamatan kerja (K3)', lainnya: 'Lainnya' };
const ROLE_TITLES = { admin: 'Admin', hrd: 'HRD' };
// Pelapor ditulis dengan namanya (2026-11-11): sebelumnya semua pelapor selain Divisi tertulis "HRD", termasuk admin.
const longDate = (value) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

const person = { select: { id: true, name: true, role: true } };
const include = {
  participant: {
    select: {
      id: true, kodePeserta: true, nama: true, email: true, status: true, divisionId: true,
      school: { select: { name: true } }, division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
    },
  },
  reporter: person, scheduler: person, completer: person,
};
const toNurturing = (row) => row && { ...row, tanggalKejadian: toDateString(row.tanggalKejadian), tanggal: row.tanggal ? toDateString(row.tanggal) : null };
// Email peserta dipakai untuk undangan nurturing, tetapi tidak dikirim ke Divisi (audit keamanan 2026-11-13).
const forViewer = (row, user) => {
  if (isStaff(user) || !row) return row;
  const participant = { ...row.participant };
  delete participant.email;
  return { ...row, participant };
};
const scope = (user) => (isStaff(user) ? {} : { participant: unitWhere(user) });

export async function list(query, user) {
  const where = { ...scope(user) };
  if (query.participantId) where.participantId = query.participantId;
  if (query.search) where.participant = { ...where.participant, OR: [{ nama: { contains: query.search, mode: 'insensitive' } }, { kodePeserta: { contains: query.search, mode: 'insensitive' } }] };
  const filtered = query.status ? { ...where, status: query.status } : where;
  const [[rows, total], counts] = await Promise.all([
    prisma.$transaction([prisma.nurturing.findMany({ where: filtered, ...toPrismaPage(query), include }), prisma.nurturing.count({ where: filtered })]),
    statusCounts(prisma.nurturing, where),
  ]);
  return { items: rows.map((row) => forViewer(toNurturing(row), user)), meta: { ...pageMeta(query, total), statusCounts: counts } };
}

async function getScoped(id, user, db = prisma) {
  const row = await db.nurturing.findFirst({ where: { id, ...scope(user) }, include });
  if (!row) throw notFound();
  return toNurturing(row);
}
export const get = async (id, user) => forViewer(await getScoped(id, user), user);

// Peserta yang bisa dilaporkan: berstatus Aktif; Divisi hanya divisinya.
export async function candidates({ search }, user) {
  const where = { deletedAt: null, status: 'aktif', ...(isStaff(user) ? {} : unitWhere(user)) };
  // Setiap kata harus ada di nama atau kode, urutannya bebas (2026-11-12): "ida jaya" menemukan "Ida Bagus Made Jaya".
  const words = (search ?? '').split(/\s+/).filter(Boolean);
  if (words.length) where.AND = words.map((word) => ({ OR: [{ nama: { contains: word, mode: 'insensitive' } }, { kodePeserta: { contains: word, mode: 'insensitive' } }] }));
  return prisma.participant.findMany({
    where, take: 50, orderBy: { nama: 'asc' },
    select: { id: true, kodePeserta: true, nama: true, school: { select: { name: true } }, division: { select: { id: true, name: true } } },
  });
}

export async function create(body, user) {
  if (body.tanggalKejadian > today()) throw invalid([{ field: 'tanggalKejadian', message: 'Tanggal kejadian tidak boleh setelah hari ini.' }]);
  const id = await prisma.$transaction(async (tx) => {
    const p = await tx.participant.findFirst({ where: { id: body.participantId, deletedAt: null }, include: { division: true, workshop: true, school: true } });
    if (!p || p.status !== 'aktif') throw invalid([{ field: 'participantId', message: 'Pilih peserta yang sedang PKL (status Aktif).' }]);
    if (!isStaff(user) && !inUnit(user, p.divisionId, p.workshopId)) throw invalid([{ field: 'participantId', message: 'Laporkan peserta di penempatan Anda.' }]);
    const row = await tx.nurturing.create({
      data: { participantId: p.id, kategori: body.kategori, tanggalKejadian: fromDateString(body.tanggalKejadian), kronologi: body.kronologi, reportedBy: user.id },
    });
    await audit.log(tx, { entity: 'nurturings', entityId: row.id, action: 'create', newValue: { participantId: p.id, kategori: body.kategori }, userId: user.id });
    for (const hrd of await users.findActiveByRole('hrd', tx)) {
      if (hrd.id === user.id) continue;
      await notifications.enqueue(tx, {
        recipient: hrd.email, template: 'laporan-nurturing',
        data: {
          name: hrd.name, pelapor: `${user.name} (${user.role === 'divisi' ? `Divisi ${p.division.name}` : ROLE_TITLES[user.role] ?? 'HRD'})`,
          nama: p.nama, kodePeserta: p.kodePeserta, sekolah: p.school?.name ?? '-', penempatan: [p.division.name, p.workshop?.name].filter(Boolean).join(', '),
          kategori: CATEGORY_TITLES[body.kategori], tanggalKejadian: longDate(body.tanggalKejadian), kronologi: body.kronologi, url: `${env.appBaseUrl}/nurturing/${row.id}`,
        },
        relatedType: 'nurturing', relatedId: row.id, createdBy: user.id,
      });
    }
    return row.id;
  });
  return get(id, user);
}

const assertStatus = (row, allowed, message) => {
  if (!allowed.includes(row.status)) throw new AppError(message, 409, 'INVALID_STATE');
};

// Ubah isi laporan (permintaan pengguna 2026-11-11): kategori, tanggal kejadian, dan kronologi, selama laporan belum
// selesai atau dibatalkan. HRD dan admin boleh mengubah laporan siapa pun; Divisi hanya laporannya sendiri. Peserta tidak
// bisa diganti: laporan untuk peserta yang salah dibatalkan HRD lalu dilaporkan ulang. Panggilan yang sudah terkirim
// tidak dikirim ulang.
const REPORT_FIELDS = ['kategori', 'tanggalKejadian', 'kronologi'];
export async function update(id, body, user) {
  if (body.tanggalKejadian > today()) throw invalid([{ field: 'tanggalKejadian', message: 'Tanggal kejadian tidak boleh setelah hari ini.' }]);
  await prisma.$transaction(async (tx) => {
    const row = await getScoped(id, user, tx);
    if (!isStaff(user) && row.reportedBy !== user.id) throw new AppError('Hanya pelapor atau HRD yang bisa mengubah laporan ini.', 403, 'FORBIDDEN');
    assertStatus(row, ['dilaporkan', 'dijadwalkan'], 'Laporan yang sudah selesai atau dibatalkan tidak bisa diubah.');
    const changed = REPORT_FIELDS.filter((field) => row[field] !== body[field]);
    if (!changed.length) return;
    await tx.nurturing.update({
      where: { id }, data: { kategori: body.kategori, tanggalKejadian: fromDateString(body.tanggalKejadian), kronologi: body.kronologi },
    });
    const pick = (source) => Object.fromEntries(changed.map((field) => [field, source[field]]));
    await audit.log(tx, { entity: 'nurturings', entityId: id, action: 'update', oldValue: pick(row), newValue: pick(body), userId: user.id });
  });
  return get(id, user);
}

// Menjadwalkan atau mengubah jadwal. Setiap penyimpanan mengirim panggilan ke siswa (email, dan WhatsApp bila nomornya ada).
export async function schedule(id, body, user) {
  if (body.tanggal < today()) throw invalid([{ field: 'tanggal', message: 'Pilih tanggal hari ini atau yang akan datang.' }]);
  await prisma.$transaction(async (tx) => {
    const row = await getScoped(id, user, tx);
    assertStatus(row, ['dilaporkan', 'dijadwalkan'], 'Nurturing ini sudah selesai atau dibatalkan.');
    await tx.nurturing.update({
      where: { id }, data: { ...body, tanggal: fromDateString(body.tanggal), status: 'dijadwalkan', scheduledBy: user.id, scheduledAt: new Date() },
    });
    await audit.log(tx, {
      entity: 'nurturings', entityId: id, action: 'schedule',
      oldValue: row.tanggal ? { tanggal: row.tanggal, waktu: row.waktu, lokasi: row.lokasi } : null, newValue: { tanggal: body.tanggal, waktu: body.waktu, lokasi: body.lokasi }, userId: user.id,
    });
    await notifications.enqueue(tx, {
      recipient: row.participant.email, template: 'panggilan-nurturing',
      data: {
        name: row.participant.nama, kodePeserta: row.participant.kodePeserta, kategori: CATEGORY_LABELS[row.kategori],
        tanggal: longDate(body.tanggal), waktu: body.waktu, lokasi: body.lokasi, kontak: body.kontakHrd,
      },
      relatedType: 'nurturing', relatedId: id, createdBy: user.id,
    });
  });
  return get(id, user);
}

// Hasil Dikembalikan langsung mengakhiri PKL (permintaan pengguna 2026-11-12, menggantikan langkah Akhiri PKL terpisah):
// status Dikembalikan dan draft surat pengembalian karena pelanggaran yang kalimatnya menyebut kategori laporan; catatan
// HRD menjadi alasan di audit log. Peserta yang sudah berhenti lebih dulu (mis. mengundurkan diri) tidak diubah lagi.
export async function complete(id, { hasil, catatan }, user) {
  await prisma.$transaction(async (tx) => {
    const row = await getScoped(id, user, tx);
    assertStatus(row, ['dijadwalkan'], 'Hasil dicatat setelah nurturing dijadwalkan.');
    await tx.nurturing.update({ where: { id }, data: { status: 'selesai', hasil, catatan, completedBy: user.id, completedAt: new Date() } });
    await audit.log(tx, { entity: 'nurturings', entityId: id, action: 'complete', newValue: { hasil }, reason: catatan, userId: user.id });
    if (hasil === 'dikembalikan') await returnParticipant(tx, row, catatan, user.id);
  });
  return get(id, user);
}
async function returnParticipant(tx, { participantId, kategori }, alasan, userId) {
  const participant = await participantRepository.findById(participantId, tx);
  if (!participant || !participants.canEnd(participant.status)) return false;
  await participants.endInTx(tx, participant, { status: 'dikembalikan', jenis: 'pelanggaran', kategori, alasan }, userId);
  return true;
}

// Susulan saat server menyala (keputusan pengguna 2026-11-12): nurturing berhasil Dikembalikan yang dicatat sebelum hasil
// itu mengakhiri PKL, sementara pesertanya masih berjalan, diakhiri dengan kategori laporannya di surat dan catatan HRD
// sebagai alasan. Pencatat hasil menjadi pelaku di audit dan pembuat suratnya.
export async function endReturnedParticipants() {
  const rows = await prisma.nurturing.findMany({
    where: { status: 'selesai', hasil: 'dikembalikan', participant: { deletedAt: null, status: { in: ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'] } } },
    orderBy: { completedAt: 'asc' }, select: { participantId: true, kategori: true, catatan: true, completedBy: true },
  });
  let ended = 0;
  for (const r of rows) if (await prisma.$transaction((tx) => returnParticipant(tx, r, r.catatan, r.completedBy))) ended += 1;
  return { ended };
}

export async function cancel(id, alasan, user) {
  await prisma.$transaction(async (tx) => {
    const row = await getScoped(id, user, tx);
    assertStatus(row, ['dilaporkan', 'dijadwalkan'], 'Nurturing yang sudah selesai atau dibatalkan tidak bisa dibatalkan lagi.');
    await tx.nurturing.update({ where: { id }, data: { status: 'dibatalkan', cancelReason: alasan } });
    await audit.log(tx, { entity: 'nurturings', entityId: id, action: 'cancel', oldValue: { status: row.status }, reason: alasan, userId: user.id });
    if (row.status !== 'dijadwalkan') return;
    await notifications.enqueue(tx, {
      recipient: row.participant.email, template: 'pembatalan-nurturing',
      data: { name: row.participant.nama, kodePeserta: row.participant.kodePeserta, tanggal: longDate(row.tanggal), waktu: row.waktu, kontak: row.kontakHrd },
      relatedType: 'nurturing', relatedId: id, createdBy: user.id,
    });
  });
  return get(id, user);
}

// Riwayat untuk instansi (Monitoring siswa): hanya yang selesai, tanpa kronologi pelapor.
export async function finishedForParticipant(participantId) {
  const rows = await prisma.nurturing.findMany({
    where: { participantId, status: 'selesai' }, orderBy: [{ tanggal: 'desc' }, { id: 'desc' }],
    select: { id: true, tanggal: true, kategori: true, hasil: true, catatan: true },
  });
  return rows.map((r) => ({ ...r, tanggal: toDateString(r.tanggal) }));
}
