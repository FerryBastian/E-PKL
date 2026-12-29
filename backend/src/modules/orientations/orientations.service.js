import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { fromDateString, today } from '../../utils/dates.js';
import { pageMeta } from '../../utils/pagination.js';
import { cleanSignaturePng } from '../../utils/signature-image.js';
import * as audit from '../audit/audit.service.js';
import * as dbis from '../dbis/dbis.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as participantsRepository from '../participants/participants.repository.js';
import { promoteIfReady, signStatement as signParticipantStatement, statementContent, statementPreviewPdf } from '../participants/participants.service.js';
import * as repository from './orientations.repository.js';

const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const longDate = (value) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

async function getOr404(id, db) {
  const session = await repository.findById(id, db);
  if (!session) throw new AppError('Sesi pembekalan tidak ditemukan.', 404, 'NOT_FOUND');
  return session;
}

// Kontak di pesan untuk peserta: "Maya Lestari, 0812-3456-7801" (nomor kosong hanya pada sesi lama yang belum diubah).
const kontakText = (session) => [session.kontakNama, session.kontakNomor].filter(Boolean).join(', ');

export async function list(query) {
  const where = {};
  if (query.waktu === 'mendatang') where.tanggal = { gte: fromDateString(today()) };
  if (query.waktu === 'lewat') where.tanggal = { lt: fromDateString(today()) };
  const direction = query.waktu === 'lewat' ? 'desc' : 'asc';
  const [items, total] = await repository.findMany(where, { skip: (query.page - 1) * query.limit, take: query.limit, orderBy: [{ tanggal: direction }, { waktu: direction }] });
  return { items, meta: pageMeta(query, total) };
}

export const get = (id) => getOr404(id);

export async function create(body, user) {
  if (body.tanggal < today()) throw invalid([{ field: 'tanggal', message: 'Pilih tanggal hari ini atau yang akan datang.' }]);
  return repository.create({ ...body, catatan: body.catatan || null, createdBy: user.id });
}

// Sesi hanya bisa diubah atau dihapus sebelum kehadiran dicatat: setelah itu kehadiran dan status DBIS peserta sudah
// bergantung pada sesi ini.
function assertEditable(session) {
  if (session.attendees.some((a) => a.kehadiran !== 'diundang')) {
    throw new AppError('Kehadiran di sesi ini sudah dicatat, jadi sesinya tidak bisa diubah atau dihapus lagi.', 409, 'INVALID_STATE');
  }
}

const SCHEDULE = ['tanggal', 'waktu', 'lokasi'];

// Mengubah sesi (antisipasi salah tanggal atau lokasi). Peserta yang sudah diundang diberi tahu bila jadwal atau
// tempatnya berubah; perubahan kontak atau catatan saja tidak mengirim pesan.
export async function update(id, body, user) {
  const session = await getOr404(id);
  assertEditable(session);
  if (body.tanggal && body.tanggal < today()) throw invalid([{ field: 'tanggal', message: 'Pilih tanggal hari ini atau yang akan datang.' }]);
  const data = { ...body, ...(body.catatan !== undefined ? { catatan: body.catatan || null } : {}) };
  const changed = Object.keys(data).filter((key) => data[key] !== session[key]);
  if (!changed.length) return session;
  await prisma.$transaction(async (tx) => {
    const updated = await repository.update(id, data, tx);
    await audit.log(tx, {
      entity: 'orientation_sessions', entityId: id, action: 'update',
      oldValue: Object.fromEntries(changed.map((key) => [key, session[key]])), newValue: Object.fromEntries(changed.map((key) => [key, updated[key]])), userId: user.id,
    });
    if (!changed.some((key) => SCHEDULE.includes(key))) return;
    for (const { participant } of session.attendees) {
      await notifications.enqueue(tx, {
        recipient: participant.email,
        template: 'perubahan-pembekalan',
        data: {
          name: participant.nama, kodePeserta: participant.kodePeserta, tanggal: longDate(updated.tanggal), waktu: updated.waktu, lokasi: updated.lokasi,
          kontak: kontakText(updated), jadwalLama: `${longDate(session.tanggal)} pukul ${session.waktu} WIB di ${session.lokasi}`,
          catatan: updated.catatan ? `Catatan: ${updated.catatan}` : 'Bawa kartu pelajar atau KTM.',
        },
        relatedType: 'orientation',
        relatedId: id,
        createdBy: user.id,
      });
    }
  });
  return get(id);
}

// Menghapus sesi yang belum berjalan. Undangannya ikut terhapus, jadi peserta kembali bisa diundang ke sesi lain.
export async function remove(id, user) {
  const session = await getOr404(id);
  assertEditable(session);
  await prisma.$transaction(async (tx) => {
    for (const { participant } of session.attendees) {
      await notifications.enqueue(tx, {
        recipient: participant.email,
        template: 'pembatalan-pembekalan',
        data: { name: participant.nama, kodePeserta: participant.kodePeserta, tanggal: longDate(session.tanggal), waktu: session.waktu, kontak: kontakText(session) },
        relatedType: 'orientation',
        relatedId: id,
        createdBy: user.id,
      });
    }
    await repository.remove(id, tx);
    await audit.log(tx, {
      entity: 'orientation_sessions', entityId: id, action: 'delete',
      oldValue: { tanggal: session.tanggal, waktu: session.waktu, lokasi: session.lokasi, peserta: session.attendees.map((a) => a.participant.id) }, userId: user.id,
    });
  });
  return { dibatalkan: session.attendees.length };
}

// Mengundang peserta Data Lengkap. Peserta yang masih punya undangan aktif di sesi lain ditolak supaya tidak dobel.
export async function invite(sessionId, participantIds, user) {
  const session = await getOr404(sessionId);
  if (session.tanggal < today()) throw new AppError('Sesi ini sudah lewat. Buat sesi baru untuk mengundang peserta.', 409, 'INVALID_STATE');
  const details = [];
  const open = new Map((await repository.findOpenInvites(participantIds)).map((x) => [x.participantId, x.sessionId]));
  const targets = [];
  for (const id of participantIds) {
    const participant = await participantsRepository.findById(id);
    if (!participant) details.push({ field: `participantIds.${id}`, message: `Peserta #${id} tidak ditemukan.` });
    else if (participant.status !== 'data_lengkap') details.push({ field: `participantIds.${id}`, message: `${participant.nama} belum berstatus Data Lengkap.` });
    else if (open.has(id)) details.push({ field: `participantIds.${id}`, message: `${participant.nama} sudah diundang ke sesi pembekalan ${open.get(id) === sessionId ? 'ini' : 'lain'}.` });
    else targets.push(participant);
  }
  if (details.length) throw new AppError('Sebagian peserta tidak bisa diundang.', 409, 'INVALID_STATE', details);

  await prisma.$transaction(async (tx) => {
    for (const participant of targets) {
      await repository.createAttendee({ sessionId, participantId: participant.id }, tx);
      await notifications.enqueue(tx, {
        recipient: participant.email,
        template: 'undangan-pembekalan',
        data: {
          name: participant.nama, kodePeserta: participant.kodePeserta, tanggal: longDate(session.tanggal), waktu: session.waktu, lokasi: session.lokasi,
          kontak: kontakText(session), catatan: session.catatan ? `Catatan: ${session.catatan}` : 'Bawa kartu pelajar atau KTM.',
        },
        relatedType: 'orientation',
        relatedId: sessionId,
        createdBy: user.id,
      });
    }
    await audit.log(tx, { entity: 'orientation_sessions', entityId: sessionId, action: 'invite', newValue: { participantIds: targets.map((p) => p.id) }, userId: user.id });
  });
  return get(sessionId);
}

// Mencatat kehadiran. Peserta yang hadir didaftarkan ke DBIS lewat adapter; jika DBIS aktif, status naik ke Siap Mulai.
export async function recordAttendance(sessionId, items, user) {
  await getOr404(sessionId);
  for (const { participantId, kehadiran } of items) {
    await prisma.$transaction(async (tx) => {
      const attendee = await repository.findAttendee(sessionId, participantId, tx);
      if (!attendee) throw new AppError(`Peserta #${participantId} tidak diundang ke sesi ini.`, 404, 'NOT_FOUND');
      if (attendee.kehadiran === kehadiran) return;
      await repository.setAttendance(attendee.id, kehadiran, tx);
      await audit.log(tx, { entity: 'orientation_attendees', entityId: attendee.id, action: 'attendance', oldValue: { kehadiran: attendee.kehadiran }, newValue: { kehadiran }, userId: user.id });
      if (kehadiran !== 'hadir') return;
      const participant = await participantsRepository.findById(participantId, tx);
      if (participant.dbisStatus !== 'aktif') {
        const result = await dbis.registerAccount(tx, participant);
        if (result?.status === 'aktif') {
          await participantsRepository.setDbisStatus(participantId, 'aktif', tx);
          await audit.log(tx, { entity: 'participants', entityId: participantId, action: 'dbis', oldValue: { dbisStatus: 'belum' }, newValue: { dbisStatus: 'aktif' }, reason: 'Didaftarkan ke DBIS saat hadir pembekalan.', userId: user.id });
        }
      }
      await promoteIfReady(tx, participantId, user.id);
    });
  }
  return get(sessionId);
}

// Surat pernyataan PKL ditandatangani peserta saat pembekalan (permintaan klien 2026-11-20): HRD membuka surat peserta
// yang diundang, peserta membacanya sampai habis, lalu membubuhkan tanda tangan di bawahnya. Hanya untuk peserta yang
// sudah dicatat hadir. Hasilnya masuk ke dokumen peserta di Data Diri PKL.
async function attendeeOr404(sessionId, participantId, db = prisma) {
  await getOr404(sessionId, db);
  const attendee = await repository.findAttendee(sessionId, participantId, db);
  if (!attendee) throw new AppError('Peserta ini tidak diundang ke sesi pembekalan ini.', 404, 'NOT_FOUND');
  return attendee;
}

export async function statement(sessionId, participantId) {
  const attendee = await attendeeOr404(sessionId, participantId);
  return { ...await statementContent(participantId), kehadiran: attendee.kehadiran };
}

export async function statementPdf(sessionId, participantId) {
  await attendeeOr404(sessionId, participantId);
  return statementPreviewPdf(participantId);
}

export async function signStatement(sessionId, participantId, { tandaTangan }, user) {
  const signature = cleanSignaturePng(Buffer.from(tandaTangan.split(',')[1], 'base64'));
  if (!signature) throw invalid([{ field: 'tandaTangan', message: 'Gambar tanda tangan tidak bisa dibaca. Hapus lalu tanda tangani lagi.' }]);
  await prisma.$transaction(async (tx) => {
    const attendee = await attendeeOr404(sessionId, participantId, tx);
    if (attendee.kehadiran !== 'hadir') throw new AppError('Catat peserta hadir dulu sebelum menandatangani surat pernyataan.', 409, 'INVALID_STATE');
    await signParticipantStatement(tx, participantId, signature, user);
  });
  return get(sessionId);
}
