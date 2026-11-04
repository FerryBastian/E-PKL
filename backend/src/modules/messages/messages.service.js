import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { statusCounts } from '../../utils/status-counts.js';
import * as audit from '../audit/audit.service.js';
import * as events from './messages.events.js';
import * as notifications from '../notifications/notifications.service.js';
import * as users from '../users/users.repository.js';

// Chat instansi dengan HRD (keputusan pengguna 2026-11-03): satu percakapan berkelanjutan per instansi, tanpa topik atau
// subjek. Pesan instansi membuat status Menunggu HRD; balasan HRD (atau tanda ditangani) membuatnya Ditangani. Email
// pemberitahuan hanya untuk pesan pertama sejak giliran berpindah, supaya beberapa pesan pendek beruntun tidak menjadi
// banyak email.
const notFound = () => new AppError('Percakapan tidak ditemukan.', 404, 'NOT_FOUND');
const author = { select: { id: true, name: true, role: true } };
const school = { select: { id: true, name: true } };
const listInclude = { school, messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { isi: true, createdAt: true, author } } };
const detailInclude = { school, handler: author, messages: { orderBy: { createdAt: 'asc' }, select: { id: true, isi: true, createdAt: true, author } } };
const toListItem = ({ messages, ...row }) => ({ ...row, pesanTerakhir: messages[0] ?? null });
// Diumumkan setelah transaksi selesai, supaya browser yang mengambil ulang pasti melihat perubahannya.
const announce = (thread) => {
  events.publish(thread);
  return thread;
};

export async function list(query) {
  const where = query.search ? { school: { name: { contains: query.search, mode: 'insensitive' } } } : {};
  const filtered = query.status ? { ...where, status: query.status } : where;
  const [[rows, total], counts] = await Promise.all([
    prisma.$transaction([prisma.messageThread.findMany({ where: filtered, ...toPrismaPage(query), include: listInclude }), prisma.messageThread.count({ where: filtered })]),
    statusCounts(prisma.messageThread, where),
  ]);
  return { items: rows.map(toListItem), meta: { ...pageMeta(query, total), statusCounts: counts } };
}

// Terbaca dicatat per pihak, bukan per orang, karena satu chat dipakai bersama banyak akun. Nilainya waktu pesan terakhir
// yang diterima pembaca, jadi pesan yang masuk sesudahnya tetap belum terbaca dan polling tanpa pesan baru tidak menulis.
async function markRead(thread, field) {
  const last = thread.messages.at(-1)?.createdAt;
  if (!last || thread[field] >= last) return thread;
  await prisma.messageThread.update({ where: { id: thread.id }, data: { [field]: last } });
  return announce({ ...thread, [field]: last });
}

// Admin bisa membuka chat, tetapi tidak dihitung HRD membaca supaya instansi tidak mengira pesannya sudah dilihat HRD.
export async function get(id, user) {
  const row = await prisma.messageThread.findUnique({ where: { id }, include: detailInclude });
  if (!row) throw notFound();
  return user.role === 'hrd' ? markRead(row, 'hrdReadAt') : row;
}

const requireSchool = (user) => {
  if (!user.schoolId) throw new AppError('Akun Anda belum terhubung ke instansi. Isi identitas instansi dulu.', 409, 'INVALID_STATE');
};

export function subscribe(user, listener) {
  if (user.role !== 'pemohon') return events.subscribeStaff(listener);
  requireSchool(user);
  return events.subscribeSchool(user.schoolId, listener);
}

// Chat milik instansi akun ini. Sebelum pesan pertama, percakapan belum ada: dikembalikan kosong dengan id null.
export async function mine(user) {
  requireSchool(user);
  const row = await prisma.messageThread.findUnique({ where: { schoolId: user.schoolId }, include: detailInclude });
  if (row) return markRead(row, 'instansiReadAt');
  return { id: null, status: null, school: await prisma.school.findUnique({ where: { id: user.schoolId }, ...school }), handler: null, messages: [] };
}

export async function send(isi, user) {
  requireSchool(user);
  return prisma.$transaction(async (tx) => {
    const before = await tx.messageThread.findUnique({ where: { schoolId: user.schoolId }, include: { school } });
    const now = new Date();
    const thread = before
      ? await tx.messageThread.update({ where: { id: before.id }, data: { status: 'menunggu_hrd', lastMessageAt: now }, include: { school } })
      : await tx.messageThread.create({ data: { schoolId: user.schoolId, lastMessageAt: now, createdAt: now }, include: { school } });
    await tx.message.create({ data: { threadId: thread.id, authorId: user.id, isi, createdAt: now } });
    if (!before) await audit.log(tx, { entity: 'message_threads', entityId: thread.id, action: 'create', newValue: { schoolId: thread.schoolId }, userId: user.id });
    if (before?.status !== 'menunggu_hrd') {
      for (const hrd of await users.findActiveByRole('hrd', tx)) {
        await notifications.enqueue(tx, {
          recipient: hrd.email, template: 'pesan-instansi',
          data: { name: hrd.name, instansi: thread.school.name, pengirim: user.name, isi, url: `${env.appBaseUrl}/pesan-instansi/${thread.id}` },
          relatedType: 'message_thread', relatedId: thread.id, createdBy: user.id,
        });
      }
    }
    return tx.messageThread.findUnique({ where: { id: thread.id }, include: detailInclude });
  }).then(announce);
}

export async function reply(id, isi, user) {
  return prisma.$transaction(async (tx) => {
    const thread = await tx.messageThread.findUnique({ where: { id }, include: { school } });
    if (!thread) throw notFound();
    const now = new Date();
    await tx.message.create({ data: { threadId: id, authorId: user.id, isi, createdAt: now } });
    await tx.messageThread.update({ where: { id }, data: { status: 'ditangani', lastMessageAt: now, handledAt: null, handledBy: null } });
    if (thread.status === 'menunggu_hrd') {
      const recipients = await tx.user.findMany({ where: { role: 'pemohon', schoolId: thread.schoolId, isActive: true }, select: { name: true, email: true } });
      for (const r of recipients) {
        await notifications.enqueue(tx, {
          recipient: r.email, template: 'balasan-hrd',
          data: { name: r.name, instansi: thread.school.name, pengirim: user.name, isi, url: `${env.appBaseUrl}/pesan-hrd` },
          relatedType: 'message_thread', relatedId: id, createdBy: user.id,
        });
      }
    }
    return tx.messageThread.findUnique({ where: { id }, include: detailInclude });
  }).then(announce);
}

// HRD menandai pesan yang tidak perlu dibalas (mis. ucapan terima kasih) supaya keluar dari antrean.
export async function markHandled(id, user) {
  return prisma.$transaction(async (tx) => {
    const thread = await tx.messageThread.findUnique({ where: { id } });
    if (!thread) throw notFound();
    if (thread.status === 'ditangani') throw new AppError('Percakapan ini sudah ditangani.', 409, 'INVALID_STATE');
    await tx.messageThread.update({ where: { id }, data: { status: 'ditangani', handledAt: new Date(), handledBy: user.id } });
    await audit.log(tx, { entity: 'message_threads', entityId: id, action: 'tandai_ditangani', oldValue: { status: thread.status }, newValue: { status: 'ditangani' }, userId: user.id });
    return tx.messageThread.findUnique({ where: { id }, include: detailInclude });
  }).then(announce);
}
