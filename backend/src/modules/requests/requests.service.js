import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { today } from '../../utils/dates.js';
import { nextDocumentNumber } from '../../utils/document-number.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { statusCounts } from '../../utils/status-counts.js';
import { inUnit, unitWhere } from '../../utils/unit-scope.js';
import * as audit from '../audit/audit.service.js';
import * as inbox from '../notifications/inbox.service.js';
import * as references from '../references/references.repository.js';
import * as repository from './requests.repository.js';

// State machine instruksi 6.1. Nilai adalah pihak yang boleh menjalankan transisi. Dibuka → Terpenuhi oleh sistem saat
// kuota penuh, atau oleh HRD yang menutup pendaftaran lebih awal (alur umum tahap 3, 2026-11-11).
// Sejak 2026-11-20 (permintaan klien) HRD tidak lagi mengembalikan pengajuan ke Divisi (Diajukan → Perlu Revisi); HRD
// langsung merevisi isinya selama Diajukan. Perlu Revisi → Diajukan tetap ada untuk pengajuan lama yang sudah dikembalikan.
export const TRANSITIONS = {
  draft: { diajukan: 'divisi' },
  diajukan: { disetujui: 'hrd', ditolak: 'hrd' },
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
const HRD_EDITABLE = ['diajukan'];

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

async function checkReferences({ divisionId, workshopId, majorIds }, db = prisma) {
  const details = [];
  if (workshopId) {
    const workshop = await references.findWorkshopById(workshopId, db);
    if (!workshop || !workshop.isActive || workshop.divisionId !== divisionId) {
      details.push({ field: 'workshopId', message: 'Pilih workshop aktif di divisi Anda.' });
    }
  }
  if (majorIds && (await repository.countActiveMajors(majorIds, db)) !== majorIds.length) {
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

// Isian yang wajib ada sejak pengajuan dikirim ke HRD. Dipakai saat Divisi mengajukan, saat HRD merevisi, dan saat HRD
// menyetujui, supaya program yang dibuka tidak pernah kosong isinya.
function checkComplete({ periodeMulai, periodeSelesai, alasan, majors }, message) {
  const missing = [];
  if (!periodeMulai) missing.push({ field: 'periodeMulai', message: 'Isi tanggal mulai.' });
  if (!periodeSelesai) missing.push({ field: 'periodeSelesai', message: 'Isi tanggal selesai.' });
  if (!alasan) missing.push({ field: 'alasan', message: 'Tulis alasan kebutuhan.' });
  // Tugas dan yang akan dipelajari tidak lagi diisi dan tidak wajib (permintaan pengguna 2026-11-17).
  if (!majors.length) missing.push({ field: 'majorIds', message: 'Pilih minimal satu jurusan.' });
  if (missing.length) throw new AppError(message, 400, 'REQUEST_INCOMPLETE', missing);
}

// Baris dikunci sampai transaksi selesai, jadi status dan isi yang diperiksa tidak berubah sebelum disimpan.
const lockRequest = (tx, id) => tx.$queryRaw`SELECT id FROM placement_requests WHERE id = ${id} FOR UPDATE`;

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

function listWhere(query, user) {
  const where = { ...scope(user) };
  if (query.tahap) where.status = { in: repository.STAGES[query.tahap] };
  if (query.status) where.status = query.status;
  if (query.jenis) where.jenis = query.jenis;
  if (query.area) where.workshop = { name: { equals: query.area, mode: 'insensitive' } };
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
  const field = query.sort.replace(/^-/, '');
  const page = ['prioritas', 'tahap'].includes(field)
    ? repository.findManyByPriority(where, query, { reverse: query.sort.startsWith('-'), byStage: field === 'tahap' })
    : repository.findMany(where, toPrismaPage(query));
  const [[items, total], counts, stages] = await Promise.all([page, statusCounts(prisma.placementRequest, where), query.tahap ? stageCounts(query, user) : null]);
  const progress = await repository.progressOf(items.map((r) => r.id));
  const date = today();
  return {
    items: items.map((r) => ({ ...withComputed(r, date), terisi: progress.terisi.get(r.id) ?? 0, pelamarMenunggu: progress.pelamarMenunggu.get(r.id) ?? 0 })),
    meta: { ...pageMeta(query, total), statusCounts: counts, ...(stages && { tahap: stages }) },
  };
}

// Angka tab: `jumlah` seluruh isi tab tanpa saringan (setiap tab punya saringannya sendiri), `cocok` yang memuat kata
// pencarian, untuk menunjukkan hasil di tab lain. Tanpa pencarian `cocok` null.
async function stageCounts(query, user) {
  const [all, found] = await Promise.all([
    statusCounts(prisma.placementRequest, listWhere({}, user)),
    query.search ? statusCounts(prisma.placementRequest, listWhere({ search: query.search }, user)) : null,
  ]);
  const perStage = (counts) => counts && Object.fromEntries(Object.entries(repository.STAGES)
    .map(([key, statuses]) => [key, statuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0)]));
  return { jumlah: perStage(all), cocok: perStage(found) };
}

// Detail membawa jumlah peserta diterima (`terisi`) dan pelamar yang belum diputuskan (`pelamarMenunggu`), supaya HRD
// tahu dampaknya sebelum menutup pendaftaran.
export async function get(id, user) {
  const request = await getScoped(id, user);
  const [terisi, pelamarMenunggu] = await Promise.all([
    prisma.participant.count({ where: { requestId: id } }),
    prisma.applicationStudent.count({ where: { application: { requestId: id }, status: { in: repository.PENDING_APPLICANT } } }),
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

// Isi pengajuan yang bisa direvisi HRD, untuk audit log dan pemberitahuan ke PIC.
const EDIT_LABELS = {
  workshopId: 'workshop', jenis: 'jenis kebutuhan', sasaran: 'peserta yang dicari', jumlah: 'jumlah peserta', periodeMulai: 'tanggal mulai',
  periodeSelesai: 'tanggal selesai', majors: 'jurusan utama', alasan: 'alasan', persyaratan: 'persyaratan', batasPendaftaran: 'usulan batas daftar',
};
const editFields = (r) => ({
  ...Object.fromEntries(Object.keys(EDIT_LABELS).filter((k) => k !== 'majors').map((k) => [k, r[k] ?? null])),
  majors: r.majors.map((m) => m.name),
});

// Divisi mengubah draft (dan pengajuan lama berstatus Perlu Revisi). HRD merevisi pengajuan yang berstatus Diajukan
// (2026-11-20, menggantikan Minta revisi): perubahannya tercatat di audit log dan PIC pengaju diberi tahu.
export async function update(id, body, user) {
  const byHrd = actorKind(user) === 'hrd';
  const { majorNames, ...data } = body;
  return withComputed(await prisma.$transaction(async (tx) => {
    await lockRequest(tx, id);
    const current = await getScoped(id, user, tx);
    if (byHrd ? !HRD_EDITABLE.includes(current.status) : !EDITABLE.includes(current.status)) {
      throw new AppError(
        byHrd ? 'HRD hanya bisa merevisi pengajuan yang berstatus Diajukan.' : 'Pengajuan hanya bisa diubah saat berstatus Draft atau Perlu Revisi.',
        409, 'INVALID_STATE',
      );
    }
    if (data.workshopId !== undefined && !byHrd) data.workshopId = ownWorkshop(user, data.workshopId);
    await checkReferences({ divisionId: current.divisionId, workshopId: data.workshopId, majorIds: data.majorIds }, tx);
    if (majorNames?.length) {
      data.majorIds = mergeIds(data.majorIds ?? current.majors.map((m) => m.id), await resolveMajorNames(tx, majorNames, user));
    }
    // Revisi HRD tidak lewat submit lagi, jadi syarat pengajuan diperiksa di sini. Draft Divisi boleh belum lengkap.
    const merged = { ...current, ...data };
    if (byHrd) checkComplete({ ...merged, majors: data.majorIds ?? current.majors }, 'Isian ini wajib ada. Lengkapi sebelum revisi disimpan.');
    checkDates(merged, { requireFuture: byHrd });
    const after = await repository.update(id, data, tx);
    if (byHrd) {
      const [before, now] = [editFields(current), editFields(after)];
      const changed = Object.keys(EDIT_LABELS).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(now[k]));
      if (changed.length) {
        const pick = (source) => Object.fromEntries(changed.map((k) => [k, source[k]]));
        await audit.log(tx, { entity: 'placement_requests', entityId: id, action: 'revisi_hrd', oldValue: pick(before), newValue: pick(now), userId: user.id });
        await notifyPic(tx, after, `Kebutuhan PKL ${after.nomor} direvisi HRD`, `HRD mengubah ${inbox.nameList(changed.map((k) => EDIT_LABELS[k]))}. Lihat isinya di detail kebutuhan.`, user);
      }
    }
    return after;
  }));
}

// Draft yang tidak jadi diajukan bisa dihapus (audit 2026-11-19: draft kosong dari "Ajukan ke HRD" yang gagal tertinggal
// selamanya). Hanya status Draft; yang sudah pernah diajukan tetap tersimpan sebagai jejak, termasuk nomornya.
export async function remove(id, user) {
  await prisma.$transaction(async (tx) => {
    const current = await getScoped(id, user, tx);
    if (current.status !== 'draft' || current.nomor) throw new AppError('Hanya draft yang belum pernah diajukan yang bisa dihapus.', 409, 'INVALID_STATE');
    await tx.placementRequest.delete({ where: { id } });
    await audit.log(tx, { entity: 'placement_requests', entityId: id, action: 'delete', oldValue: auditFields(current), userId: user.id });
  });
}

export async function submit(id, user) {
  const updated = await prisma.$transaction(async (tx) => {
    await lockRequest(tx, id);
    const current = await getScoped(id, user, tx);
    assertTransition(current.status, 'diajukan', actorKind(user));
    checkComplete(current, 'Pengajuan belum lengkap. Lengkapi isian berikut sebelum diajukan.');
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

// Perubahan status oleh HRD diberitahukan ke PIC pengaju lewat notifikasi aplikasi (sejak 2026-11-19, sebelumnya email).
function notifyPic(tx, request, judul, isi, user) {
  return inbox.notify(tx, {
    recipients: [request.pic], exceptUserId: user.id, jenis: 'status-kebutuhan', judul, isi,
    tautan: `/kebutuhan/${request.id}`, relatedType: 'placement_request', relatedId: request.id,
  });
}

const reviewNotice = {
  disetujui: (r) => [`Kebutuhan PKL ${r.nomor} disetujui`, `HRD mengesahkan ${r.jumlah} peserta dan akan membuka program PKL.${r.reviewNote ? ` Catatan HRD: ${r.reviewNote}` : ''}`],
  ditolak: (r) => [`Kebutuhan PKL ${r.nomor} ditolak`, `Alasan: ${r.reviewNote}`],
};

// Review HRD: setujui (boleh menurunkan jumlah menjadi jumlah yang disahkan, tidak melebihi usulan Divisi) atau tolak.
// Minta revisi dihapus 2026-11-20; HRD merevisi sendiri lewat update.
export async function review(id, { keputusan, catatan, jumlah }, user) {
  if (keputusan === 'ditolak' && !catatan) throw invalid([{ field: 'catatan', message: 'Tulis alasan penolakan.' }]);
  const updated = await prisma.$transaction(async (tx) => {
    await lockRequest(tx, id);
    const current = await getScoped(id, user, tx);
    assertTransition(current.status, keputusan, actorKind(user));
    if (keputusan === 'disetujui') checkComplete(current, 'Pengajuan belum lengkap. Revisi isian berikut sebelum disetujui.');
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
    await notifyPic(tx, after, ...reviewNotice[keputusan](after), user);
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
    await notifyPic(tx, after, `Program PKL ${after.nomor} dibuka`, `Kuota ${after.jumlah} peserta tampil di portal dan menerima pendaftaran sampai ${inbox.tanggal(batasPendaftaran)}.`, user);
    return after;
  });
  return withComputed(updated);
}

// HRD menutup pendaftaran sebelum kuota penuh (alur umum tahap 3): status Terpenuhi, kuota hilang dari portal, dan
// pelamar yang belum diputuskan tidak bisa diterima lagi (penerimaan hanya untuk kuota Dibuka). Baris dikunci seperti saat
// penerimaan supaya tidak bertabrakan dengan penerimaan peserta terakhir.
export async function close(id, { alasan }, user) {
  await prisma.$transaction(async (tx) => {
    await lockRequest(tx, id);
    const current = await getScoped(id, user, tx);
    assertTransition(current.status, 'terpenuhi', actorKind(user));
    const { count } = await repository.updateStatusIf(id, 'dibuka', { status: 'terpenuhi', closedBy: user.id, closedAt: new Date(), closeReason: alasan }, tx);
    if (!count) throw new AppError('Status pengajuan baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    const after = await repository.findById(id, tx);
    await audit.log(tx, { entity: 'placement_requests', entityId: id, action: 'close', oldValue: auditFields(current), newValue: auditFields(after), reason: alasan, userId: user.id });
    const terisi = await tx.participant.count({ where: { requestId: id } });
    await notifyPic(tx, after, `Pendaftaran ${after.nomor} ditutup`, `HRD menutup pendaftaran dengan ${terisi} dari ${after.jumlah} peserta diterima. Alasan: ${alasan}`, user);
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
