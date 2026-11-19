import { prisma } from '../../config/prisma.js';
import { currentCompanyId, runWithCompany } from '../../utils/company-context.js';
import { defaultCompanyId } from '../companies/companies.service.js';
import { requireInstitution } from '../../utils/institution.js';
import { AppError } from '../../utils/app-error.js';
import { addDays, daysBetween, today } from '../../utils/dates.js';
import { pageMeta } from '../../utils/pagination.js';
import * as audit from '../audit/audit.service.js';
import * as inbox from '../notifications/inbox.service.js';
import * as users from '../users/users.repository.js';
import * as repository from './mou.repository.js';
import * as schools from './schools.repository.js';

const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const auditFields = (mou) => ({
  status: mou.status, nomor: mou.nomor, tanggalMulai: mou.tanggalMulai, tanggalBerakhir: mou.tanggalBerakhir, fileId: mou.fileId,
  ...(mou.reviewNote ? { reviewNote: mou.reviewNote } : {}),
});

// Aktif berarti status `aktif` DAN hari ini di dalam masa berlaku; status saja tidak cukup (instruksi 5.2).
export async function hasActiveMou(schoolId, date = today(), db = prisma) {
  return (await repository.countActiveOn(schoolId, date, db)) > 0;
}

// Unggahan dan hasil pemeriksaan MOU diberitahukan lewat notifikasi aplikasi (2026-11-19, sebelumnya email): unggahan ke
// HRD, hasilnya ke akun instansi pengunggah.
const masaBerlaku = (mou) => `${inbox.tanggal(mou.tanggalMulai)} sampai ${inbox.tanggal(mou.tanggalBerakhir)}`;
function notifyUploader(tx, mou, jenis, judul, isi) {
  if (!mou.fromInstitution || !mou.creator) return null;
  return inbox.notify(tx, { recipients: [mou.creator], jenis, judul, isi, tautan: '/identitas-instansi', relatedType: 'mou', relatedId: mou.id });
}

async function getOr404(id, db) {
  const mou = await repository.findById(id, db);
  if (!mou) throw new AppError('MOU tidak ditemukan.', 404, 'NOT_FOUND');
  return mou;
}

// Berkas MOU dan proposal harus unggahan akun itu sendiri dengan kategori yang sesuai; berkas yang sudah tertaut boleh
// dikirim ulang apa adanya (`keep`). Tanpa syarat ini HRD bisa menempelkan id berkas lain (dokumen peserta, CV, berkas
// perusahaan lain) ke MOU lalu mengunduhnya (audit keamanan 2026-11-13).
export async function assertMouFile(fileId, actor, { db = prisma, category = 'mou', keep = null, field = 'fileId' } = {}) {
  if (fileId === keep) return;
  const file = await repository.findFile(fileId, db);
  if (!file || file.uploadedBy !== actor.id || file.category !== category) {
    throw invalid([{ field, message: 'File tidak ditemukan. Unggah ulang file.' }]);
  }
}

function checkDates({ tanggalMulai, tanggalBerakhir }) {
  if (tanggalMulai && tanggalBerakhir && tanggalBerakhir < tanggalMulai) {
    throw invalid([{ field: 'tanggalBerakhir', message: 'Tanggal berakhir tidak boleh sebelum tanggal mulai.' }]);
  }
}

export async function listBySchool(schoolId) {
  if (!await schools.findActiveById(schoolId)) throw new AppError('Sekolah tidak ditemukan.', 404, 'NOT_FOUND');
  return repository.findBySchool(schoolId);
}

// MOU diunggah akun instansi (keputusan pengguna 2026-11-02): file, nomor, dan masa berlaku wajib. Tersimpan sebagai
// draft unggahan instansi sampai HRD memvalidasi atau menolaknya; hanya satu yang boleh menunggu dalam satu waktu.
// MOU dari instansi menjadi milik perusahaan yang dipilih di halaman Identitas instansi (header X-Company), atau perusahaan
// pertama; pembuatannya berjalan di dalam konteks perusahaan itu (docs/multi-perusahaan.md).
export async function submitByInstitution(user, body) {
  requireInstitution(user);
  checkDates(body);
  return runWithCompany(currentCompanyId() ?? await defaultCompanyId(), () => prisma.$transaction(async (tx) => {
    const file = await repository.findFile(body.fileId, tx);
    if (!file || file.uploadedBy !== user.id || file.category !== 'mou') {
      throw invalid([{ field: 'fileId', message: 'File tidak ditemukan. Unggah ulang file MOU.' }]);
    }
    if (await repository.countPendingFromInstitution(user.schoolId, tx)) {
      throw new AppError('Masih ada MOU yang menunggu pemeriksaan HRD. Tunggu hasilnya sebelum mengunggah lagi.', 409, 'INVALID_STATE');
    }
    const mou = await repository.create({ ...body, schoolId: user.schoolId, status: 'draft', fromInstitution: true, createdBy: user.id }, tx);
    await audit.log(tx, { entity: 'mou', entityId: mou.id, action: 'create', newValue: { ...auditFields(mou), fromInstitution: true }, userId: user.id });
    await inbox.notify(tx, {
      recipients: await users.findActiveByRole('hrd', tx), jenis: 'mou-diunggah', judul: `${mou.school.name} mengunggah MOU`,
      isi: `${user.name} mengunggah MOU nomor ${mou.nomor}, berlaku ${masaBerlaku(mou)}. Periksa lalu validasi atau tolak.`,
      tautan: `/sekolah/${mou.schoolId}`, relatedType: 'mou', relatedId: mou.id,
    });
    return mou;
  }));
}

// Halaman Identitas instansi: semua MOU instansi akun ini, terbaru di atas, beserta apakah sedang menunggu HRD.
export async function listForInstitution(user) {
  if (!user.schoolId) return { items: [], mouAktif: false, menunggu: false };
  const items = await repository.findBySchool(user.schoolId);
  return {
    items: items.map(({ creator, validator, ...m }) => ({ ...m, pengunggah: creator?.name ?? null, pemeriksa: validator?.name ?? null })),
    mouAktif: await hasActiveMou(user.schoolId),
    menunggu: items.some((m) => m.status === 'draft' && m.fromInstitution),
  };
}

export async function listPending(query) {
  const [items, total] = await repository.findPendingFromInstitution({ skip: (query.page - 1) * query.limit, take: query.limit });
  return { items, meta: pageMeta(query, total) };
}

// Langkah "Upload MOU": MOU tersimpan sebagai draft, data boleh belum lengkap.
export async function create(schoolId, body, actor, db = null) {
  const run = async (tx) => {
    if (!await schools.findActiveById(schoolId, tx)) throw new AppError('Sekolah tidak ditemukan.', 404, 'NOT_FOUND');
    if (body.fileId) await assertMouFile(body.fileId, actor, { db: tx, field: db ? 'mou.fileId' : 'fileId' });
    checkDates(body);
    const mou = await repository.create({ ...body, schoolId, status: 'draft', createdBy: actor.id }, tx);
    await audit.log(tx, { entity: 'mou', entityId: mou.id, action: 'create', newValue: auditFields(mou), userId: actor.id });
    return mou;
  };
  return db ? run(db) : prisma.$transaction(run);
}

// Langkah "Lengkapi Data": hanya selama draft. MOU yang sudah divalidasi diarsipkan lalu diganti MOU baru.
export async function update(id, body, actor) {
  return prisma.$transaction(async (tx) => {
    const current = await getOr404(id, tx);
    if (current.status !== 'draft') {
      throw new AppError('MOU yang sudah divalidasi tidak bisa diubah. Arsipkan lalu unggah MOU baru.', 409, 'INVALID_STATE');
    }
    if (body.fileId) await assertMouFile(body.fileId, actor, { db: tx, keep: current.fileId });
    checkDates({ ...current, ...body });
    const mou = await repository.update(id, body, tx);
    await audit.log(tx, { entity: 'mou', entityId: id, action: 'update', oldValue: auditFields(current), newValue: auditFields(mou), userId: actor.id });
    return mou;
  });
}

// Langkah "Validasi": MOU yang masa berlakunya sudah lewat langsung tercatat kedaluwarsa (untuk arsip MOU lama).
export async function validate(id, actor) {
  return prisma.$transaction(async (tx) => {
    const current = await getOr404(id, tx);
    if (current.status !== 'draft') throw new AppError('Hanya MOU berstatus Draft yang bisa divalidasi.', 409, 'INVALID_STATE');
    const missing = [];
    if (!current.nomor) missing.push({ field: 'nomor', message: 'Isi nomor MOU.' });
    if (!current.tanggalMulai) missing.push({ field: 'tanggalMulai', message: 'Isi tanggal mulai.' });
    if (!current.tanggalBerakhir) missing.push({ field: 'tanggalBerakhir', message: 'Isi tanggal berakhir.' });
    if (!current.fileId) missing.push({ field: 'fileId', message: 'Unggah file MOU.' });
    if (missing.length) throw new AppError('Data MOU belum lengkap. Lengkapi data sebelum validasi.', 400, 'MOU_INCOMPLETE', missing);
    checkDates(current);
    const status = current.tanggalBerakhir < today() ? 'kedaluwarsa' : 'aktif';
    const mou = await repository.update(id, { status, validatedBy: actor.id, validatedAt: new Date() }, tx);
    await audit.log(tx, { entity: 'mou', entityId: id, action: 'validate', oldValue: auditFields(current), newValue: auditFields(mou), userId: actor.id });
    await notifyUploader(tx, mou, 'mou-divalidasi', `MOU ${mou.school.name} divalidasi`, `MOU nomor ${mou.nomor} berlaku ${masaBerlaku(mou)}.`);
    return mou;
  });
}

// Penolakan hanya untuk draft; alasan wajib dan tampil di halaman Identitas instansi supaya instansi bisa mengunggah ulang.
export async function reject(id, alasan, actor) {
  return prisma.$transaction(async (tx) => {
    const current = await getOr404(id, tx);
    if (current.status !== 'draft') throw new AppError('Hanya MOU berstatus Draft yang bisa ditolak.', 409, 'INVALID_STATE');
    const mou = await repository.update(id, { status: 'ditolak', reviewNote: alasan, validatedBy: actor.id, validatedAt: new Date() }, tx);
    await audit.log(tx, { entity: 'mou', entityId: id, action: 'reject', oldValue: auditFields(current), newValue: auditFields(mou), reason: alasan, userId: actor.id });
    await notifyUploader(tx, mou, 'mou-ditolak', `MOU ${mou.school.name} ditolak`, `Alasan: ${alasan}. Unggah ulang MOU yang sudah diperbaiki di Identitas instansi.`);
    return mou;
  });
}

export async function archive(id, reason, actor) {
  return prisma.$transaction(async (tx) => {
    const current = await getOr404(id, tx);
    if (current.status === 'arsip') throw new AppError('MOU sudah diarsipkan.', 409, 'INVALID_STATE');
    const mou = await repository.update(id, { status: 'arsip' }, tx);
    await audit.log(tx, { entity: 'mou', entityId: id, action: 'archive', oldValue: auditFields(current), newValue: auditFields(mou), reason: reason || null, userId: actor.id });
    return mou;
  });
}

export async function expiring(days) {
  const from = today();
  return (await repository.findActiveEndingBetween(from, addDays(from, days))).map((mou) => ({ ...mou, sisaHari: daysBetween(from, mou.tanggalBerakhir) }));
}

// Peserta boleh diterima tanpa MOU aktif (keputusan klien 2026-11-11), tetapi MOU tetap wajib dilengkapi setelah peserta
// bergabung. Daftar ini memuat instansi yang punya peserta berjalan (belum selesai) tanpa MOU aktif hari ini, untuk
// Monitoring HRD.
const JOINED = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'];
export async function schoolsWithoutMou(date = today()) {
  const groups = await prisma.participant.groupBy({ by: ['schoolId'], where: { deletedAt: null, status: { in: JOINED } }, _count: { _all: true } });
  const active = await repository.findActiveSchoolIds(groups.map((g) => g.schoolId), date);
  const peserta = new Map(groups.filter((g) => !active.has(g.schoolId)).map((g) => [g.schoolId, g._count._all]));
  if (!peserta.size) return [];
  const rows = await prisma.school.findMany({ where: { id: { in: [...peserta.keys()] }, deletedAt: null }, select: { id: true, name: true } });
  return rows.map((school) => ({ school, peserta: peserta.get(school.id) }))
    .sort((a, b) => b.peserta - a.peserta || a.school.name.localeCompare(b.school.name, 'id'));
}

// Job harian: MOU aktif yang tanggal berakhirnya sudah lewat menjadi kedaluwarsa.
export async function expireOverdue(date = today()) {
  const overdue = await repository.findActiveEndedBefore(date);
  let count = 0;
  for (const mou of overdue) {
    await prisma.$transaction(async (tx) => {
      const { count: changed } = await repository.markExpired(mou.id, tx);
      if (!changed) return;
      count += 1;
      await audit.log(tx, {
        entity: 'mou', entityId: mou.id, action: 'expire', oldValue: { status: 'aktif' }, newValue: { status: 'kedaluwarsa' }, reason: 'Masa berlaku berakhir (otomatis).',
      });
    });
  }
  return { expired: count };
}
