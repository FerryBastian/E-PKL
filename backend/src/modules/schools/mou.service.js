import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { addDays, daysBetween, today } from '../../utils/dates.js';
import * as audit from '../audit/audit.service.js';
import * as repository from './mou.repository.js';
import * as schools from './schools.repository.js';

const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const auditFields = (mou) => ({
  status: mou.status, nomor: mou.nomor, tanggalMulai: mou.tanggalMulai, tanggalBerakhir: mou.tanggalBerakhir, fileId: mou.fileId,
});

// Aktif berarti status `aktif` DAN hari ini di dalam masa berlaku; status saja tidak cukup (instruksi 5.2).
export async function hasActiveMou(schoolId, date = today(), db = prisma) {
  return (await repository.countActiveOn(schoolId, date, db)) > 0;
}

async function getOr404(id, db) {
  const mou = await repository.findById(id, db);
  if (!mou) throw new AppError('MOU tidak ditemukan.', 404, 'NOT_FOUND');
  return mou;
}

export async function assertMouFile(fileId, db = prisma) {
  const file = await repository.findFile(fileId, db);
  if (!file) throw invalid([{ field: 'fileId', message: 'File tidak ditemukan. Unggah ulang file MOU.' }]);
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

// Langkah "Upload MOU": MOU tersimpan sebagai draft, data boleh belum lengkap.
export async function create(schoolId, body, actor, db = null) {
  const run = async (tx) => {
    if (!await schools.findActiveById(schoolId, tx)) throw new AppError('Sekolah tidak ditemukan.', 404, 'NOT_FOUND');
    if (body.fileId) await assertMouFile(body.fileId, tx);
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
    if (body.fileId) await assertMouFile(body.fileId, tx);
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
