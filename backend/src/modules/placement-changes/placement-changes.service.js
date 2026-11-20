import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { fromDateString, toDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { statusCounts } from '../../utils/status-counts.js';
import { inUnit, unitPicsWhere, unitWhere } from '../../utils/unit-scope.js';
import * as audit from '../audit/audit.service.js';
import * as inbox from '../notifications/inbox.service.js';
import * as users from '../users/users.repository.js';

// Rolling dan perbantuan peserta (workflow bagian 1 dan C).
// - Rolling: divisi asal (atau HRD) mengusulkan perpindahan permanen ke divisi/WS lain; divisi tujuan menyetujui, lalu HRD.
//   Penempatan peserta berubah mulai tanggal efektif dan tercatat di audit log.
// - Perbantuan: divisi yang butuh bantuan (atau HRD) meminta peserta dari divisi lain untuk rentang tertentu; divisi asal
//   peserta menyetujui, lalu HRD. Master Data tidak berubah; perbantuan hanya dicatat dan ditampilkan.
const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const notFound = () => new AppError('Usulan tidak ditemukan.', 404, 'NOT_FOUND');
const isStaff = (user) => user.role === 'admin' || user.role === 'hrd';
const shortDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
const placeName = (division, workshop) => [division?.name, workshop?.name].filter(Boolean).join(', ');

// Keterangan PKL Berjalan (2026-11-12): rolling yang diterapkan dan perbantuan yang disetujui HRD ikut tercatat di kolom
// Keterangan peserta, dengan gaya catatan klien ("Perbantuan ke elektro BMI"). Catatan HRD yang sudah ada tidak dihapus;
// catatan baru masuk di baris berikutnya. Bila gabungannya melewati batas 500 karakter, hanya catatan baru yang disimpan
// (nilai lama tetap ada di audit log).
export const KETERANGAN_MAX = 500;
export function appendNote(current, line) {
  const text = current?.trim() ? `${current.trim()}\n${line}` : line;
  return text.length <= KETERANGAN_MAX ? text : line;
}

// Setiap langkah diberitahukan lewat notifikasi aplikasi (2026-11-19, sebelumnya email), kecuali ke pelakunya sendiri.
const JENIS = { rolling: 'Rolling', perbantuan: 'Perbantuan' };
const pics = (divisionId, workshopId, db) => db.user.findMany({ where: unitPicsWhere(divisionId, workshopId), select: { id: true } });
function notify(tx, change, recipients, judul, keterangan, user) {
  const periode = change.tanggalSelesai ? `${shortDate(change.tanggalMulai)} sampai ${shortDate(change.tanggalSelesai)}` : `mulai ${shortDate(change.tanggalMulai)}`;
  return inbox.notify(tx, {
    recipients, exceptUserId: user.id, jenis: 'rolling-perbantuan', judul,
    isi: `${placeName(change.fromDivision, change.fromWorkshop)} ke ${placeName(change.toDivision, change.toWorkshop)}, ${periode}. ${keterangan}`,
    tautan: `/rolling/${change.id}`, relatedType: 'placement_change', relatedId: change.id,
  });
}
const subject = (change) => `${JENIS[change.jenis]} ${change.participant.nama}`;

const include = {
  participant: { select: { id: true, kodePeserta: true, nama: true, status: true, tanggalMasuk: true, tanggalSelesai: true, school: { select: { name: true } } } },
  fromDivision: { select: { id: true, name: true } }, fromWorkshop: { select: { id: true, name: true } },
  toDivision: { select: { id: true, name: true } }, toWorkshop: { select: { id: true, name: true } },
  requester: { select: { id: true, name: true, email: true, role: true } },
  divisionApprover: { select: { id: true, name: true } }, hrdApprover: { select: { id: true, name: true } },
};
const ELIGIBLE = ['aktif', 'siap_mulai'];
const toChange = (row) => row && ({
  ...row,
  tanggalMulai: toDateString(row.tanggalMulai),
  tanggalSelesai: toDateString(row.tanggalSelesai),
  participant: { ...row.participant, tanggalMasuk: toDateString(row.participant.tanggalMasuk), tanggalSelesai: toDateString(row.participant.tanggalSelesai) },
  // Penempatan (divisi dan workshop) yang harus menyetujui lebih dulu: tujuan untuk rolling, asal peserta untuk perbantuan.
  divisiTertujuId: row.jenis === 'rolling' ? row.toDivisionId : row.fromDivisionId,
  workshopTertujuId: row.jenis === 'rolling' ? row.toWorkshopId : row.fromWorkshopId,
});
// Satu sisi usulan ("from" asal, "to" tujuan) menurut satuan kerja akun: divisinya, dan workshopnya bila akun terikat workshop.
const side = (user, prefix) => ({ [`${prefix}DivisionId`]: user.divisionId ?? -1, ...(user.workshopId ? { [`${prefix}WorkshopId`]: user.workshopId } : {}) });
// Divisi melihat usulan yang menyangkut penempatannya (asal atau tujuan); PIC workshop hanya yang menyangkut workshopnya.
const scope = (user) => (isStaff(user) ? {} : { OR: [side(user, 'from'), side(user, 'to')] });

// Menunggu penempatan tertuju (tujuan untuk rolling, asal untuk perbantuan) atau, setelah itu, menunggu HRD.
const waitingFor = (user) => (isStaff(user)
  ? { status: 'disetujui_divisi' }
  : { status: 'diajukan', OR: [{ jenis: 'rolling', ...side(user, 'to') }, { jenis: 'perbantuan', ...side(user, 'from') }] });

export async function list(query, user) {
  const where = query.menunggu ? { AND: [scope(user), waitingFor(user)] } : { ...scope(user) };
  if (query.jenis) where.jenis = query.jenis;
  if (query.search) where.participant = { OR: [{ nama: { contains: query.search, mode: 'insensitive' } }, { kodePeserta: { contains: query.search, mode: 'insensitive' } }] };
  const filtered = query.status ? { ...where, status: query.status } : where;
  const [[rows, total], counts] = await Promise.all([
    prisma.$transaction([prisma.placementChange.findMany({ where: filtered, ...toPrismaPage(query), include }), prisma.placementChange.count({ where: filtered })]),
    statusCounts(prisma.placementChange, where),
  ]);
  return { items: rows.map(toChange), meta: { ...pageMeta(query, total), statusCounts: counts } };
}

export async function get(id, user) {
  const row = await prisma.placementChange.findFirst({ where: { id, ...scope(user) }, include });
  if (!row) throw notFound();
  return toChange(row);
}

// Peserta yang bisa dipilih: rolling dari penempatan sendiri (divisi, atau workshop bagi PIC workshop), perbantuan dari
// penempatan lain; HRD semua. Kolom workshop boleh kosong, jadi pengecualiannya ditulis eksplisit (NOT pada kolom kosong
// membuang barisnya di SQL).
const outsideUnit = (user) => [
  { divisionId: { not: user.divisionId ?? -1 } },
  ...(user.workshopId ? [{ workshopId: null }, { workshopId: { not: user.workshopId } }] : []),
];
export async function candidates({ jenis, search }, user) {
  const where = { deletedAt: null, status: { in: ELIGIBLE } };
  if (!isStaff(user)) {
    if (jenis === 'rolling') Object.assign(where, unitWhere(user));
    else where.AND = [{ OR: outsideUnit(user) }];
  }
  if (search) where.OR = [{ nama: { contains: search, mode: 'insensitive' } }, { kodePeserta: { contains: search, mode: 'insensitive' } }];
  const rows = await prisma.participant.findMany({
    where, take: 50, orderBy: { nama: 'asc' },
    select: { id: true, kodePeserta: true, nama: true, tanggalMasuk: true, tanggalSelesai: true, division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } } },
  });
  return rows.map((r) => ({ ...r, tanggalMasuk: toDateString(r.tanggalMasuk), tanggalSelesai: toDateString(r.tanggalSelesai) }));
}

export async function create(body, user) {
  const date = today();
  const koreksi = body.koreksi === true;
  if (koreksi && (!isStaff(user) || body.jenis !== 'rolling')) throw invalid([{ field: 'koreksi', message: 'Rolling koreksi hanya bisa dicatat HRD.' }]);
  return prisma.$transaction(async (tx) => {
    const p = await tx.participant.findFirst({ where: { id: body.participantId, deletedAt: null }, include: { division: true } });
    if (!p || !ELIGIBLE.includes(p.status)) throw invalid([{ field: 'participantId', message: 'Pilih peserta yang berstatus Aktif atau Siap Mulai.' }]);
    // Pengusul: rolling dari penempatan asal peserta; perbantuan ke penempatan pengusul sendiri (divisinya, dan workshopnya
    // bagi PIC yang terikat workshop). HRD memilih tujuan sendiri.
    let toDivisionId = body.toDivisionId;
    let toWorkshopId = body.toWorkshopId ?? null;
    const unitLabel = user.workshopId ? 'workshop' : 'divisi';
    if (!isStaff(user)) {
      if (body.jenis === 'rolling' && !inUnit(user, p.divisionId, p.workshopId)) throw invalid([{ field: 'participantId', message: `Rolling hanya untuk peserta ${unitLabel} Anda.` }]);
      if (body.jenis === 'perbantuan') {
        if (inUnit(user, p.divisionId, p.workshopId)) throw invalid([{ field: 'participantId', message: `Perbantuan meminta peserta dari ${unitLabel} lain.` }]);
        toDivisionId = user.divisionId;
        if (user.workshopId) {
          if (toWorkshopId && toWorkshopId !== user.workshopId) throw invalid([{ field: 'toWorkshopId', message: 'Perbantuan hanya bisa diminta untuk workshop Anda sendiri.' }]);
          toWorkshopId = user.workshopId;
        }
      }
    }
    const details = [];
    if (!toDivisionId) details.push({ field: 'toDivisionId', message: 'Pilih divisi tujuan.' });
    const division = toDivisionId && await tx.division.findFirst({ where: { id: toDivisionId, isActive: true } });
    if (toDivisionId && !division) details.push({ field: 'toDivisionId', message: 'Pilih divisi aktif.' });
    if (toWorkshopId) {
      const ws = await tx.workshop.findFirst({ where: { id: toWorkshopId, isActive: true, divisionId: toDivisionId ?? -1 } });
      if (!ws) details.push({ field: 'toWorkshopId', message: 'Pilih workshop aktif di divisi tujuan.' });
    }
    // Rolling tanpa workshop tujuan hanya bisa disetujui PIC tingkat divisi. Bila divisi itu hanya punya PIC workshop,
    // usulannya akan macet tanpa penyetuju (audit 2026-11-19), jadi workshop tujuan wajib dipilih.
    if (body.jenis === 'rolling' && !koreksi && division && !toWorkshopId) {
      const divisionPic = await tx.user.count({ where: unitPicsWhere(toDivisionId, null) });
      if (!divisionPic) details.push({ field: 'toWorkshopId', message: `Pilih workshop tujuan. ${division.name} belum punya PIC tingkat divisi, jadi usulan perlu ditujukan ke PIC workshop.` });
    }
    // Tujuan harus berbeda dari penempatan peserta sekarang (divisi atau workshop), untuk rolling maupun perbantuan.
    if (toDivisionId === p.divisionId && toWorkshopId === (p.workshopId ?? null)) {
      details.push({ field: 'toWorkshopId', message: 'Pilih divisi atau workshop tujuan yang berbeda dari penempatan sekarang.' });
    }
    const masuk = toDateString(p.tanggalMasuk);
    const selesai = toDateString(p.tanggalSelesai);
    // Rolling koreksi mencatat perpindahan yang sudah terjadi, jadi tanggalnya justru tidak boleh di masa depan.
    if (koreksi && body.tanggalMulai > date) details.push({ field: 'tanggalMulai', message: 'Rolling koreksi untuk perpindahan yang sudah terjadi: tanggal mulai paling lambat hari ini.' });
    else if (!koreksi && body.tanggalMulai < date) details.push({ field: 'tanggalMulai', message: 'Tanggal mulai tidak boleh sebelum hari ini.' });
    else if (body.tanggalMulai < masuk || body.tanggalMulai > selesai) details.push({ field: 'tanggalMulai', message: 'Tanggal mulai harus di dalam periode PKL peserta.' });
    // Riwayat penempatan harus urut: koreksi tidak boleh mendahului rolling yang sudah berlaku sesudah tanggal itu.
    if (koreksi && !details.length && await tx.placementChange.count({
      where: { participantId: p.id, jenis: 'rolling', appliedAt: { not: null }, tanggalMulai: { gte: fromDateString(body.tanggalMulai) } },
    })) details.push({ field: 'tanggalMulai', message: 'Sudah ada rolling yang berlaku pada atau setelah tanggal ini. Pilih tanggal sesudahnya.' });
    if (body.jenis === 'perbantuan') {
      if (!body.tanggalSelesai) details.push({ field: 'tanggalSelesai', message: 'Isi tanggal akhir perbantuan.' });
      else if (body.tanggalSelesai < body.tanggalMulai || body.tanggalSelesai > selesai) details.push({ field: 'tanggalSelesai', message: 'Tanggal akhir harus setelah tanggal mulai dan tidak melewati akhir PKL.' });
    }
    if (details.length) throw invalid(details);
    if (await tx.placementChange.count({ where: { participantId: p.id, status: { in: ['diajukan', 'disetujui_divisi'] } } })) {
      throw new AppError('Peserta ini masih punya usulan rolling/perbantuan yang belum selesai diproses.', 409, 'INVALID_STATE');
    }
    const now = new Date();
    const created = await tx.placementChange.create({
      data: {
        participantId: p.id, jenis: body.jenis, fromDivisionId: p.divisionId, fromWorkshopId: p.workshopId, toDivisionId, toWorkshopId,
        alasan: body.alasan, tanggalMulai: fromDateString(body.tanggalMulai), tanggalSelesai: body.jenis === 'perbantuan' ? fromDateString(body.tanggalSelesai) : null, requestedBy: user.id,
        // Rolling koreksi langsung disetujui HRD di kedua langkah dan diterapkan saat itu juga.
        ...(koreksi ? { koreksi: true, status: 'disetujui', divisionApprovedBy: user.id, divisionApprovedAt: now, hrdApprovedBy: user.id, hrdApprovedAt: now } : {}),
      },
      include,
    });
    const change = toChange(created);
    if (koreksi) {
      await applyRolling(tx, change.id);
      await audit.log(tx, { entity: 'placement_changes', entityId: change.id, action: 'koreksi', newValue: { participantId: p.id, toDivisionId, toWorkshopId, tanggalMulai: change.tanggalMulai }, reason: body.alasan, userId: user.id });
      // Temuan penempatan terbuka milik peserta ini selesai ditindaklanjuti dengan rolling koreksi.
      await tx.placementAnomaly.updateMany({
        where: { participantId: p.id, status: 'terbuka', ...(body.anomaliId ? { id: body.anomaliId } : {}) },
        data: { status: 'ditindaklanjuti', placementChangeId: change.id, resolvedBy: user.id, resolvedAt: now },
      });
      const terkait = [...await pics(change.fromDivisionId, change.fromWorkshopId, tx), ...await pics(change.toDivisionId, change.toWorkshopId, tx)];
      await notify(tx, change, terkait, `Rolling koreksi ${change.participant.nama} dicatat HRD`, `Penempatan peserta dikoreksi mulai ${shortDate(change.tanggalMulai)}. Alasan: ${body.alasan}`, user);
      return toChange(await tx.placementChange.findUnique({ where: { id: change.id }, include }));
    }
    await audit.log(tx, { entity: 'placement_changes', entityId: change.id, action: 'create', newValue: { jenis: change.jenis, participantId: p.id, toDivisionId, tanggalMulai: change.tanggalMulai }, userId: user.id });
    await notify(tx, change, await pics(change.divisiTertujuId, change.workshopTertujuId, tx), `${subject(change)} menunggu persetujuan Anda`, `Diajukan oleh ${user.name}.`, user);
    return change;
  });
}

// Langkah 1 oleh PIC divisi tertuju (HRD boleh mewakili); langkah 2 oleh HRD. Rolling yang sudah tiba tanggalnya langsung diterapkan.
export async function approve(id, user) {
  return prisma.$transaction(async (tx) => {
    const change = toChange(await tx.placementChange.findFirst({ where: { id, ...scope(user) }, include }));
    if (!change) throw notFound();
    // Peserta bisa berhenti saat usulannya masih menunggu; usulan seperti itu hanya bisa ditolak.
    if (['diajukan', 'disetujui_divisi'].includes(change.status) && !ELIGIBLE.includes(change.participant.status)) {
      throw new AppError('Peserta sudah selesai atau sudah diakhiri. Tolak usulan ini.', 409, 'INVALID_STATE');
    }
    if (change.status === 'diajukan') {
      if (!isStaff(user) && !inUnit(user, change.divisiTertujuId, change.workshopTertujuId)) throw new AppError('Persetujuan langkah ini oleh divisi atau workshop tertuju.', 403, 'FORBIDDEN');
      await tx.placementChange.update({ where: { id }, data: { status: 'disetujui_divisi', divisionApprovedBy: user.id, divisionApprovedAt: new Date() } });
      await audit.log(tx, { entity: 'placement_changes', entityId: id, action: 'approve', oldValue: { status: 'diajukan' }, newValue: { status: 'disetujui_divisi' }, userId: user.id });
      await notify(tx, change, await users.findActiveByRole('hrd', tx), `${subject(change)} menunggu persetujuan HRD`, `Disetujui divisi tertuju oleh ${user.name}.`, user);
    } else if (change.status === 'disetujui_divisi') {
      if (!isStaff(user)) throw new AppError('Persetujuan akhir oleh HRD.', 403, 'FORBIDDEN');
      await tx.placementChange.update({ where: { id }, data: { status: 'disetujui', hrdApprovedBy: user.id, hrdApprovedAt: new Date() } });
      await audit.log(tx, { entity: 'placement_changes', entityId: id, action: 'approve', oldValue: { status: 'disetujui_divisi' }, newValue: { status: 'disetujui' }, userId: user.id });
      if (change.jenis === 'rolling' && change.tanggalMulai <= today()) await applyRolling(tx, id);
      if (change.jenis === 'perbantuan') await notePerbantuan(tx, change);
      const keterangan = change.jenis === 'rolling'
        ? `Penempatan peserta berubah mulai ${shortDate(change.tanggalMulai)}.`
        : 'Penempatan utama peserta tidak berubah.';
      const terkait = [change.requester, ...await pics(change.fromDivisionId, change.fromWorkshopId, tx), ...await pics(change.toDivisionId, change.toWorkshopId, tx)];
      await notify(tx, change, terkait, `${subject(change)} disetujui HRD`, keterangan, user);
    } else {
      throw new AppError('Usulan ini sudah selesai diproses.', 409, 'INVALID_STATE');
    }
    return toChange(await tx.placementChange.findUnique({ where: { id }, include }));
  });
}

export async function reject(id, alasan, user) {
  return prisma.$transaction(async (tx) => {
    const change = toChange(await tx.placementChange.findFirst({ where: { id, ...scope(user) }, include }));
    if (!change) throw notFound();
    if (!['diajukan', 'disetujui_divisi'].includes(change.status)) throw new AppError('Usulan ini sudah selesai diproses.', 409, 'INVALID_STATE');
    if (!isStaff(user) && (change.status !== 'diajukan' || !inUnit(user, change.divisiTertujuId, change.workshopTertujuId))) {
      throw new AppError('Usulan ini hanya bisa ditolak divisi tertuju atau HRD.', 403, 'FORBIDDEN');
    }
    await tx.placementChange.update({ where: { id }, data: { status: 'ditolak', rejectReason: alasan } });
    await audit.log(tx, { entity: 'placement_changes', entityId: id, action: 'reject', oldValue: { status: change.status }, newValue: { status: 'ditolak' }, reason: alasan, userId: user.id });
    await notify(tx, change, [change.requester], `${subject(change)} ditolak`, `Ditolak oleh ${user.name}. Alasan: ${alasan}`, user);
    return toChange(await tx.placementChange.findUnique({ where: { id }, include }));
  });
}

// Perbantuan tidak mengubah penempatan, jadi satu-satunya jejaknya di PKL Berjalan adalah kolom Keterangan.
async function notePerbantuan(tx, change) {
  const p = await tx.participant.findUnique({ where: { id: change.participantId }, select: { keterangan: true } });
  const line = `Perbantuan ke ${placeName(change.toDivision, change.toWorkshop)} ${shortDate(change.tanggalMulai)} sampai ${shortDate(change.tanggalSelesai)}`;
  const keterangan = appendNote(p.keterangan, line);
  await tx.participant.update({ where: { id: change.participantId }, data: { keterangan } });
  await audit.log(tx, {
    entity: 'participants', entityId: change.participantId, action: 'perbantuan', oldValue: { keterangan: p.keterangan }, newValue: { keterangan },
    reason: `Perbantuan disetujui HRD (usulan #${change.id}): ${change.alasan}`,
  });
}

// Mengubah penempatan peserta untuk rolling yang disetujui; tercatat di audit log peserta beserta alasannya, dan
// penempatan asalnya dicatat di Keterangan.
async function applyRolling(tx, id) {
  const change = await tx.placementChange.findUnique({ where: { id }, include: { participant: true, fromDivision: true, fromWorkshop: true } });
  if (change.appliedAt || change.status !== 'disetujui' || change.jenis !== 'rolling') return false;
  // Peserta bisa berhenti di antara persetujuan dan tanggal efektif rolling.
  if (!ELIGIBLE.includes(change.participant.status)) return false;
  const line = `Rolling dari ${placeName(change.fromDivision, change.fromWorkshop)} mulai ${shortDate(toDateString(change.tanggalMulai))}`;
  const before = { divisionId: change.participant.divisionId, workshopId: change.participant.workshopId, keterangan: change.participant.keterangan };
  const after = { divisionId: change.toDivisionId, workshopId: change.toWorkshopId, keterangan: appendNote(change.participant.keterangan, line) };
  await tx.participant.update({ where: { id: change.participantId }, data: after });
  await tx.placementChange.update({ where: { id }, data: { appliedAt: new Date() } });
  await audit.log(tx, {
    entity: 'participants', entityId: change.participantId, action: 'update_penempatan', oldValue: before, newValue: after,
    reason: `${change.koreksi ? 'Rolling koreksi dicatat HRD' : 'Rolling disetujui HRD'} (usulan #${id}): ${change.alasan}`,
  });
  return true;
}

// Job harian: rolling yang disetujui dan tanggal efektifnya sudah tiba diterapkan ke Master Data.
export async function applyDueRollings(date = today()) {
  const due = await prisma.placementChange.findMany({
    where: { jenis: 'rolling', status: 'disetujui', appliedAt: null, tanggalMulai: { lte: fromDateString(date) } }, select: { id: true },
  });
  let applied = 0;
  for (const { id } of due) if (await prisma.$transaction((tx) => applyRolling(tx, id))) applied += 1;
  return { applied };
}
