import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { fromDateString, today } from '../../utils/dates.js';
import { pageMeta } from '../../utils/pagination.js';
import * as audit from '../audit/audit.service.js';
import * as dbis from '../dbis/dbis.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as participantsRepository from '../participants/participants.repository.js';
import { promoteIfReady } from '../participants/participants.service.js';
import * as repository from './orientations.repository.js';

const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const longDate = (value) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

async function getOr404(id, db) {
  const session = await repository.findById(id, db);
  if (!session) throw new AppError('Sesi pembekalan tidak ditemukan.', 404, 'NOT_FOUND');
  return session;
}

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
          kontak: session.kontakHrd, catatan: session.catatan ? `Catatan: ${session.catatan}` : 'Bawa kartu pelajar atau KTM.',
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
