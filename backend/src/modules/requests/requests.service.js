import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { today } from '../../utils/dates.js';
import { nextDocumentNumber } from '../../utils/document-number.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { statusCounts } from '../../utils/status-counts.js';
import { inUnit, unitWhere } from '../../utils/unit-scope.js';
import * as audit from '../audit/audit.service.js';
import { status as dbisStatus } from '../dbis/dbis.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as references from '../references/references.repository.js';
import * as repository from './requests.repository.js';

// State machine instruksi 6.1. Nilai adalah pihak yang boleh menjalankan transisi. Dibuka → Terpenuhi oleh sistem saat
// kuota penuh, atau oleh HRD yang menutup pendaftaran lebih awal (alur umum tahap 3, 2026-11-11).
export const TRANSITIONS = {
  draft: { diajukan: 'divisi' },
  diajukan: { perlu_revisi: 'hrd', disetujui: 'hrd', ditolak: 'hrd' },
  perlu_revisi: { diajukan: 'divisi' },
  disetujui: { dibuka: 'hrd' },
  dibuka: { terpenuhi: ['sistem', 'hrd'] },
  ditolak: {},
  terpenuhi: {},
};
export const LABELS = {
  draft: 'Draft', diajukan: 'Diajukan', perlu_revisi: 'Perlu Revisi', disetujui: 'Disetujui', ditolak: 'Ditolak', dibuka: 'Dibuka', terpenuhi: 'Terpenuhi',
};
const EDITABLE = ['draft', 'perlu_revisi'];

const actorKind = (user) => (user.role === 'admin' || user.role === 'hrd' ? 'hrd' : user.role);
const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const notFound = () => new AppError('Pengajuan kebutuhan tidak ditemukan.', 404, 'NOT_FOUND');

export function assertTransition(from, to, kind) {
  if (![TRANSITIONS[from]?.[to]].flat().includes(kind)) {
    throw new AppError(`Pengajuan berstatus ${LABELS[from]} tidak bisa diubah ke ${LABELS[to]}.`, 409, 'INVALID_TRANSITION');
  }
}

// Divisi hanya melihat pengajuan divisinya sendiri (instruksi bagian 4); PIC yang terikat workshop hanya pengajuan workshopnya.
const scope = (user) => (user.role === 'divisi' ? unitWhere(user) : {});

async function getScoped(id, user, db = prisma) {
  const request = await repository.findById(id, db);
  if (!request || (user.role === 'divisi' && !inUnit(user, request.divisionId, request.workshopId))) throw notFound();
  return request;
}

// PIC yang terikat workshop hanya mengajukan untuk workshopnya: tanpa isian atau "Semua workshop" otomatis jadi workshopnya,
// workshop lain ditolak. PIC tanpa workshop bebas memilih.
function ownWorkshop(user, workshopId) {
  if (user.role !== 'divisi' || !user.workshopId) return workshopId;
  if (workshopId && workshopId !== user.workshopId) {
    throw invalid([{ field: 'workshopId', message: 'Akun Anda terikat ke satu workshop. Kebutuhan hanya bisa diajukan untuk workshop itu.' }]);
  }
  return user.workshopId;
}

const withComputed = (request, date = today()) => ({
  ...request,
  pendaftaranDitutup: request.status === 'dibuka' && Boolean(request.batasPendaftaran) && request.batasPendaftaran < date,
});

async function checkReferences({ divisionId, workshopId, majorIds }) {
  const details = [];
  if (workshopId) {
    const workshop = await references.findWorkshopById(workshopId);
    if (!workshop || !workshop.isActive || workshop.divisionId !== divisionId) {
      details.push({ field: 'workshopId', message: 'Pilih workshop aktif di divisi Anda.' });
    }
  }
  if (majorIds && (await repository.countActiveMajors(majorIds)) !== majorIds.length) {
    details.push({ field: 'majorIds', message: 'Ada jurusan yang tidak ditemukan atau sudah nonaktif.' });
  }
  if (details.length) throw invalid(details);
}

function checkDates({ periodeMulai, periodeSelesai, batasPendaftaran }, { requireFuture = false } = {}) {
  const details = [];
  const date = today();
  if (periodeMulai && periodeSelesai && periodeSelesai <= periodeMulai) {
    details.push({ field: 'periodeSelesai', message: 'Tanggal selesai harus setelah tanggal mulai.' });
  }
  if (requireFuture && periodeMulai && periodeMulai < date) {
    details.push({ field: 'periodeMulai', message: 'Tanggal mulai sudah lewat. Pilih tanggal mulai yang akan datang.' });
  }
  if (batasPendaftaran) {
    if (batasPendaftaran < date) details.push({ field: 'batasPendaftaran', message: 'Batas pendaftaran sudah lewat.' });
    else if (periodeMulai && batasPendaftaran > periodeMulai) {
      details.push({ field: 'batasPendaftaran', message: 'Batas pendaftaran harus sebelum atau sama dengan tanggal mulai PKL.' });
    }
  }
  if (details.length) throw invalid(details);
}

// Jurusan baru yang diketik PIC langsung masuk daftar jurusan (keputusan pengguna 2026-11-02); HRD tetap bisa mengganti
// nama atau menonaktifkannya di Referensi. Nama yang sama tanpa memandang huruf besar/kecil memakai jurusan yang sudah
// ada, dan jurusan nonaktif dengan nama itu diaktifkan lagi. Mengembalikan id jurusan sesuai urutan nama.
async function resolveMajorNames(tx, names, user) {
  const ids = [];
  for (const name of names ?? []) {
    const existing = await repository.findMajorByName(name, tx);
    if (existing && !existing.isActive) {
      await repository.activateMajor(existing.id, tx);
      await audit.log(tx, { entity: 'majors', entityId: existing.id, action: 'update', oldValue: { isActive: false }, newValue: { isActive: true }, userId: user.id });
    }
    if (existing) {
      ids.push(existing.id);
      continue;
    }
    const created = await repository.createMajor({ name, createdBy: user.id }, tx);
    await audit.log(tx, { entity: 'majors', entityId: created.id, action: 'create', newValue: { name: created.name }, userId: user.id });
    ids.push(created.id);
  }
  return ids;
}
const mergeIds = (...lists) => [...new Set(lists.flat())];

const auditFields = (r) => ({ status: r.status, jumlah: r.jumlah, batasPendaftaran: r.batasPendaftaran, reviewNote: r.reviewNote, closeReason: r.closeReason });

// Email selalu; DBIS bila mode adapter mendukung notifikasi (instruksi bagian 9).
async function notifyPic(tx, request, keterangan) {
  for (const channel of ['email', ...(dbisStatus().supportsNotifications ? ['dbis'] : [])]) {
    await enqueuePic(tx, request, keterangan, channel);
  }
}

function enqueuePic(tx, request, keterangan, channel) {
  return notifications.enqueue(tx, {
    channel,
    recipient: request.pic.email,
    template: 'status-kebutuhan',
    data: {
      name: request.pic.name,
      nomor: request.nomor,
      divisi: request.division.name,
      status: LABELS[request.status],
      keterangan,
      url: `${env.appBaseUrl}/kebutuhan/${request.id}`,
    },
    relatedType: 'placement_request',
    relatedId: request.id,
  });
}

function listWhere(query, user) {
  const where = { ...scope(user) };
  if (query.status) where.status = query.status;
  if (query.jenis) where.jenis = query.jenis;
  if (query.divisionId && user.role !== 'divisi') where.divisionId = query.divisionId;
  if (query.search) {
    where.OR = [
      { nomor: { contains: query.search, mode: 'insensitive' } },
      { division: { name: { contains: query.search, mode: 'insensitive' } } },
      { workshop: { name: { contains: query.search, mode: 'insensitive' } } },
    ];
  }
  return where;
}

// Kebutuhan per divisi untuk HRD (permintaan pengguna 2026-11-16, mengikuti modal surat permohonan yang dikelompokkan per
// divisi). Kepala kelompok berisi jumlah kuota per status; divisi dengan pengajuan yang menunggu review HRD di atas, lalu
// menurut nama. Jumlah per status mengabaikan filter status supaya kepala selalu menunjukkan seluruh divisi; divisi tanpa
// kuota di status yang dipilih tidak dikirim. Isi kelompok dimuat lewat daftar biasa dengan `divisionId`.
// Satu divisi bisa punya beberapa workshop (permintaan pengguna 2026-11-16), jadi setiap kelompok juga membawa `workshops`
// dengan hitungan yang sama: urut nama, kuota tanpa workshop (`workshop: null`, "Semua workshop") di akhir.
export async function groups(query, user) {
  const where = listWhere({ ...query, status: undefined }, user);
  const rows = await prisma.placementRequest.findMany({
    where, select: { status: true, division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } } },
  });
  const counted = (g, row) => {
    g.statusCounts[row.status] = (g.statusCounts[row.status] ?? 0) + 1;
    if (!query.status || row.status === query.status) g.total += 1;
  };
  const byDivision = new Map();
  const counts = {};
  for (const row of rows) {
    const group = byDivision.get(row.division.id) ?? { division: row.division, total: 0, statusCounts: {}, byWorkshop: new Map() };
    const key = row.workshop?.id ?? 0;
    const ws = group.byWorkshop.get(key) ?? { workshop: row.workshop, total: 0, statusCounts: {} };
    counted(group, row);
    counted(ws, row);
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    group.byWorkshop.set(key, ws);
    byDivision.set(row.division.id, group);
  }
  const byName = (a, b) => (!a.workshop) - (!b.workshop) || (a.workshop?.name ?? '').localeCompare(b.workshop?.name ?? '', 'id');
  const waiting = (g) => g.statusCounts.diajukan ?? 0;
  const sorted = [...byDivision.values()].filter((g) => g.total > 0)
    .map(({ byWorkshop, ...g }) => ({ ...g, workshops: [...byWorkshop.values()].filter((w) => w.total > 0).sort(byName) }))
    .sort((a, b) => waiting(b) - waiting(a) || a.division.name.localeCompare(b.division.name, 'id'));
  const items = sorted.slice((query.page - 1) * query.limit, query.page * query.limit);
  return { items, meta: { ...pageMeta(query, sorted.length), statusCounts: counts } };
}

export async function list(query, user) {
  const where = listWhere(query, user);
  const byPriority = query.sort.replace(/^-/, '') === 'prioritas';
  const page = byPriority ? repository.findManyByPriority(where, query, query.sort.startsWith('-')) : repository.findMany(where, toPrismaPage(query));
  const [[items, total], counts] = await Promise.all([page, statusCounts(prisma.placementRequest, where)]);
  const date = today();
  return { items: items.map((r) => withComputed(r, date)), meta: { ...pageMeta(query, total), statusCounts: counts } };
}

// Detail membawa jumlah peserta diterima (`terisi`) dan pelamar yang belum diputuskan (`pelamarMenunggu`), supaya HRD
// tahu dampaknya sebelum menutup pendaftaran.
export async function get(id, user) {
  const request = await getScoped(id, user);
  const [terisi, pelamarMenunggu] = await Promise.all([
    prisma.participant.count({ where: { requestId: id } }),
    prisma.applicationStudent.count({ where: { application: { requestId: id }, status: { in: ['pengajuan_masuk', 'interview'] } } }),
  ]);
  return { ...withComputed(request), terisi, pelamarMenunggu };
}

export async function create(body, user) {
  if (!user.divisionId) throw new AppError('Akun Anda belum terhubung ke divisi. Hubungi admin.', 409, 'INVALID_STATE');
  const { majorNames, ...rest } = body;
  const data = { ...rest, divisionId: user.divisionId, workshopId: ownWorkshop(user, rest.workshopId) };
  await checkReferences(data);
  checkDates(data);
  const request = await prisma.$transaction(async (tx) => {
    const majorIds = mergeIds(data.majorIds, await resolveMajorNames(tx, majorNames, user));
    const created = await repository.create({ ...data, majorIds, picUserId: user.id, status: 'draft', createdBy: user.id }, tx);
    await audit.log(tx, { entity: 'placement_requests', entityId: created.id, action: 'create', newValue: auditFields(created), userId: user.id });
    return created;
  });
  return withComputed(request);
}

export async function update(id, body, user) {
  const current = await getScoped(id, user);
  if (!EDITABLE.includes(current.status)) {
    throw new AppError('Pengajuan hanya bisa diubah saat berstatus Draft atau Perlu Revisi.', 409, 'INVALID_STATE');
  }
  const { majorNames, ...data } = body;
  if (data.workshopId !== undefined) data.workshopId = ownWorkshop(user, data.workshopId);
  await checkReferences({ divisionId: current.divisionId, workshopId: data.workshopId, majorIds: data.majorIds });
  checkDates({ ...current, ...data });
  return withComputed(await prisma.$transaction(async (tx) => {
    if (majorNames?.length) {
      data.majorIds = mergeIds(data.majorIds ?? current.majors.map((m) => m.id), await resolveMajorNames(tx, majorNames, user));
    }
    return repository.update(id, data, tx);
  }));
}

export async function submit(id, user) {
  const updated = await prisma.$transaction(async (tx) => {
    const current = await getScoped(id, user, tx);
    assertTransition(current.status, 'diajukan', actorKind(user));
    const missing = [];
    if (!current.periodeMulai) missing.push({ field: 'periodeMulai', message: 'Isi tanggal mulai.' });
    if (!current.periodeSelesai) missing.push({ field: 'periodeSelesai', message: 'Isi tanggal selesai.' });
    if (!current.alasan) missing.push({ field: 'alasan', message: 'Tulis alasan kebutuhan.' });
    // Jobdesk wajib supaya tidak ada lowongan tanpa keterangan pekerjaan (2026-11-11).
    if (!current.tugas) missing.push({ field: 'tugas', message: 'Tulis tugas peserta selama PKL.' });
    // Yang akan dipelajari ikut wajib (permintaan pengguna 2026-11-12), sama seperti tugas.
    if (!current.kompetensi) missing.push({ field: 'kompetensi', message: 'Tulis keterampilan yang akan dipelajari.' });
    if (!current.majors.length) missing.push({ field: 'majorIds', message: 'Pilih minimal satu jurusan.' });
    if (missing.length) throw new AppError('Pengajuan belum lengkap. Lengkapi isian berikut sebelum diajukan.', 400, 'REQUEST_INCOMPLETE', missing);
    checkDates(current, { requireFuture: true });

    const nomor = current.nomor ?? await nextDocumentNumber(tx, 'REQ');
    const { count } = await repository.updateStatusIf(id, current.status, { status: 'diajukan', nomor, submittedAt: new Date() }, tx);
    if (!count) throw new AppError('Status pengajuan baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    const after = await repository.findById(id, tx);
    await audit.log(tx, { entity: 'placement_requests', entityId: id, action: 'submit', oldValue: auditFields(current), newValue: auditFields(after), userId: user.id });
    return after;
  });
  return withComputed(updated);
}

const reviewText = {
  perlu_revisi: (r) => `Catatan HRD: ${r.reviewNote}\n\nPerbaiki pengajuan sesuai catatan, lalu ajukan kembali.`,
  disetujui: (r) => `Jumlah yang disahkan: ${r.jumlah} peserta. HRD akan membuka kuota untuk pendaftaran.${r.reviewNote ? `\n\nCatatan HRD: ${r.reviewNote}` : ''}`,
  ditolak: (r) => `Alasan: ${r.reviewNote}`,
};

// Review HRD: setujui (boleh menurunkan jumlah menjadi jumlah yang disahkan, tidak melebihi usulan Divisi), minta revisi,
// atau tolak.
export async function review(id, { keputusan, catatan, jumlah }, user) {
  if ((keputusan === 'perlu_revisi' || keputusan === 'ditolak') && !catatan) {
    throw invalid([{ field: 'catatan', message: keputusan === 'ditolak' ? 'Tulis alasan penolakan.' : 'Tulis catatan revisi untuk Divisi.' }]);
  }
  const updated = await prisma.$transaction(async (tx) => {
    const current = await getScoped(id, user, tx);
    assertTransition(current.status, keputusan, actorKind(user));
    if (keputusan === 'disetujui' && jumlah > current.jumlah) {
      throw invalid([{ field: 'jumlah', message: `Jumlah yang disahkan paling banyak ${current.jumlah} peserta, sesuai usulan Divisi.` }]);
    }
    const data = { status: keputusan, reviewedBy: user.id, reviewedAt: new Date(), reviewNote: catatan || null };
    if (keputusan === 'disetujui' && jumlah) data.jumlah = jumlah;
    const { count } = await repository.updateStatusIf(id, current.status, data, tx);
    if (!count) throw new AppError('Status pengajuan baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    const after = await repository.findById(id, tx);
    await audit.log(tx, {
      entity: 'placement_requests', entityId: id, action: 'review', oldValue: auditFields(current), newValue: auditFields(after), reason: catatan || null, userId: user.id,
    });
    await notifyPic(tx, after, reviewText[keputusan](after));
    return after;
  });
  return withComputed(updated);
}

export async function publish(id, { batasPendaftaran, persyaratan }, user) {
  const updated = await prisma.$transaction(async (tx) => {
    const current = await getScoped(id, user, tx);
    assertTransition(current.status, 'dibuka', actorKind(user));
    checkDates({ periodeMulai: current.periodeMulai, batasPendaftaran });
    const data = { status: 'dibuka', batasPendaftaran, publishedAt: new Date() };
    if (persyaratan !== undefined) data.persyaratan = persyaratan;
    const { count } = await repository.updateStatusIf(id, current.status, data, tx);
    if (!count) throw new AppError('Status pengajuan baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    const after = await repository.findById(id, tx);
    await audit.log(tx, { entity: 'placement_requests', entityId: id, action: 'publish', oldValue: auditFields(current), newValue: auditFields(after), userId: user.id });
    const batas = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${batasPendaftaran}T00:00:00Z`));
    await notifyPic(tx, after, `Kuota ${after.jumlah} peserta sudah tampil di portal dan menerima pendaftaran sampai ${batas}.`);
    return after;
  });
  return withComputed(updated);
}

// HRD menutup pendaftaran sebelum kuota penuh (alur umum tahap 3): status Terpenuhi, kuota hilang dari portal, dan
// pelamar yang belum diputuskan tidak bisa diterima lagi (penerimaan hanya untuk kuota Dibuka). Baris dikunci seperti saat
// penerimaan supaya tidak bertabrakan dengan penerimaan peserta terakhir.
export async function close(id, { alasan }, user) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM placement_requests WHERE id = ${id} FOR UPDATE`;
    const current = await getScoped(id, user, tx);
    assertTransition(current.status, 'terpenuhi', actorKind(user));
    const { count } = await repository.updateStatusIf(id, 'dibuka', { status: 'terpenuhi', closedBy: user.id, closedAt: new Date(), closeReason: alasan }, tx);
    if (!count) throw new AppError('Status pengajuan baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    const after = await repository.findById(id, tx);
    await audit.log(tx, { entity: 'placement_requests', entityId: id, action: 'close', oldValue: auditFields(current), newValue: auditFields(after), reason: alasan, userId: user.id });
    const terisi = await tx.participant.count({ where: { requestId: id } });
    await notifyPic(tx, after, `Pendaftaran ditutup HRD dengan ${terisi} dari ${after.jumlah} peserta diterima.\n\nAlasan: ${alasan}`);
  });
  return get(id, user);
}

// Dipanggil penerimaan peserta (Fase 4) di dalam transaksi yang sama, setelah baris pengajuan dikunci.
export async function markFulfilled(tx, id) {
  const current = await repository.findById(id, tx);
  assertTransition(current.status, 'terpenuhi', 'sistem');
  await repository.updateStatusIf(id, 'dibuka', { status: 'terpenuhi' }, tx);
  await audit.log(tx, { entity: 'placement_requests', entityId: id, action: 'fulfilled', oldValue: { status: 'dibuka' }, newValue: { status: 'terpenuhi' } });
}
