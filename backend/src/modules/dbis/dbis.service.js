import { prisma } from '../../config/prisma.js';
import * as participants from '../participants/participants.repository.js';
import { AppError } from '../../utils/app-error.js';
import { toCsv, parseCsv } from '../../utils/csv.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import * as audit from '../audit/audit.service.js';
import { dbisAdapter, dbisMode } from './dbis.adapter.js';
import * as repository from './dbis.repository.js';

export const status = () => ({ mode: dbisMode(), supportsNotifications: dbisAdapter().supportsNotifications });

// Setiap panggilan ke DBIS dicatat, berhasil atau gagal (kriteria Fase 6).
async function call(db, { direction, entity, entityId, request }, fn) {
  try {
    const response = await fn();
    await repository.log({ direction, entity, entityId, status: 'sukses', request, response: response ?? null }, db);
    return response;
  } catch (error) {
    await repository.log({ direction, entity, entityId, status: 'gagal', request, response: { error: error.message } }, db);
    throw error;
  }
}

export const registerAccount = (db, participant) => call(db, {
  direction: 'keluar', entity: 'participants', entityId: participant.id,
  request: { mode: dbisMode(), action: 'createOrUpdateAccount', email: participant.email, kodePeserta: participant.kodePeserta },
}, () => dbisAdapter().createOrUpdateAccount(participant));

export const sendNotification = (db, { email, title, body, outboxId }) => call(db, {
  direction: 'keluar', entity: 'notification_outbox', entityId: outboxId, request: { mode: dbisMode(), action: 'sendNotification', email, title },
}, () => dbisAdapter().sendNotification({ email, title, body }));

export const supportsActivity = () => dbisAdapter().supportsActivity;

// Absensi, izin, lost time, dan penilaian peserta dibaca langsung dari DBIS dan tidak disimpan. Log hanya mencatat
// rentang yang diminta dan jumlah baris yang diterima, bukan isinya.
export const fetchActivity = async (participant, range) => {
  const request = { mode: dbisMode(), action: 'getActivity', kodePeserta: participant.kodePeserta, from: range.from, to: range.to };
  try {
    const activity = await dbisAdapter().getActivity(participant, range);
    await repository.log({
      direction: 'masuk', entity: 'participants', entityId: participant.id, status: 'sukses', request,
      response: { absensi: activity.attendance.length, izin: activity.leaves.length, penilaian: activity.scores.evaluations.length },
    });
    return activity;
  } catch (error) {
    await repository.log({ direction: 'masuk', entity: 'participants', entityId: participant.id, status: 'gagal', request, response: { error: error.message } });
    throw error;
  }
};

// Peserta yang perlu didaftarkan di DBIS secara manual: Data Lengkap atau Siap Mulai yang belum aktif.
export async function exportCsv(user) {
  const rows = await participants.findForDbisExport();
  const headers = ['kode_peserta', 'nama', 'email', 'sekolah', 'divisi', 'workshop', 'tanggal_masuk', 'tanggal_selesai', 'status'];
  const csv = toCsv(headers, rows.map((r) => ({
    kode_peserta: r.kodePeserta, nama: r.nama, email: r.email, sekolah: r.school.name, divisi: r.division.name, workshop: r.workshop?.name ?? '',
    tanggal_masuk: r.tanggalMasuk.toISOString().slice(0, 10), tanggal_selesai: r.tanggalSelesai.toISOString().slice(0, 10), status: 'belum',
  })));
  await repository.log({ direction: 'ekspor', entity: 'participants', status: 'sukses', request: { userId: user.id }, response: { jumlah: rows.length } });
  return { csv, count: rows.length };
}

// Impor status aktivasi dari DBIS. Kolom wajib: email dan status (aktif/belum). Peserta dicocokkan lewat email.
export async function importCsv(buffer, user, onActivated) {
  const rows = parseCsv(buffer.toString('utf8'));
  if (!rows.length || !('email' in rows[0]) || !('status' in rows[0])) {
    throw new AppError('File harus CSV dengan kolom email dan status.', 400, 'VALIDATION_ERROR', [{ field: 'file', message: 'File harus CSV dengan kolom email dan status.' }]);
  }
  const result = { diperbarui: 0, tidakDitemukan: [], tidakValid: [] };
  for (const [index, row] of rows.entries()) {
    const email = row.email.toLowerCase();
    const value = row.status.toLowerCase();
    if (!['aktif', 'belum'].includes(value)) {
      result.tidakValid.push({ baris: index + 2, email, alasan: 'Status harus aktif atau belum.' });
      continue;
    }
    const participant = await participants.findByEmail(email);
    if (!participant) {
      result.tidakDitemukan.push({ baris: index + 2, email });
      continue;
    }
    if (participant.dbisStatus === value) continue;
    await prisma.$transaction(async (tx) => {
      await participants.setDbisStatus(participant.id, value, tx);
      await audit.log(tx, { entity: 'participants', entityId: participant.id, action: 'dbis', oldValue: { dbisStatus: participant.dbisStatus }, newValue: { dbisStatus: value }, reason: 'Impor CSV DBIS', userId: user.id });
      if (value === 'aktif') await onActivated(tx, participant.id, user.id);
    });
    result.diperbarui += 1;
  }
  await repository.log({ direction: 'impor', entity: 'participants', status: 'sukses', request: { userId: user.id, baris: rows.length }, response: result });
  return result;
}

export async function listLogs(query) {
  const where = {};
  if (query.entity) where.entity = query.entity;
  if (query.entityId) where.entityId = query.entityId;
  const [items, total] = await repository.findLogs(where, toPrismaPage(query));
  return { items, meta: pageMeta(query, total) };
}
