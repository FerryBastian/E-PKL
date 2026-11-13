import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { defaultCompanyId } from '../companies/companies.service.js';
import { currentCompanyId } from '../../utils/company-context.js';
import { requireInstitution } from '../../utils/institution.js';
import { AppError } from '../../utils/app-error.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { statusCounts } from '../../utils/status-counts.js';
import * as audit from '../audit/audit.service.js';
import { CHAT_EXTRA_MIMES, purge as purgeFile, store as storeFile } from '../files/files.service.js';

// Chat akun instansi: satu percakapan per instansi per perusahaan (docs/multi-perusahaan.md). Perusahaannya dipilih di
// halaman Chat HRD (header X-Company); tanpa pilihan, perusahaan pertama.
const myThreadKey = async (user, db) => ({ schoolId_companyId: { schoolId: user.schoolId, companyId: currentCompanyId() ?? await defaultCompanyId(db) } });
import * as events from './messages.events.js';

// Chat instansi dengan HRD (keputusan pengguna 2026-11-03): satu percakapan berkelanjutan per instansi, tanpa topik atau
// subjek. Pesan instansi membuat status Menunggu HRD; balasan HRD, atau HRD membuka chatnya, membuatnya Ditangani. Chat tidak
// mengirim email (keputusan pengguna 2026-11-04): pemberitahuannya di dalam aplikasi, lewat SSE.
const notFound = () => new AppError('Percakapan tidak ditemukan.', 404, 'NOT_FOUND');
const author = { select: { id: true, name: true, role: true } };
const school = { select: { id: true, name: true } };
const file = { select: { id: true, originalName: true, mime: true, size: true } };
const listInclude = { school, messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { isi: true, createdAt: true, deletedAt: true, author, file } } };
const detailInclude = { school, handler: author, messages: { orderBy: { createdAt: 'asc' }, select: { id: true, isi: true, createdAt: true, deletedAt: true, author, file } } };
const toListItem = ({ messages, ...row }) => ({ ...row, pesanTerakhir: messages[0] ?? null });
// Pesan berisi teks, file, atau keduanya. File diunggah bersama pesannya dan tidak pernah dirujuk lewat id dari browser,
// supaya file orang lain tidak bisa ditempelkan ke chat untuk mendapat akses.
const requireContent = (isi, upload) => {
  if (!isi && !upload) throw new AppError('Tulis pesan atau lampirkan file.', 400, 'VALIDATION_ERROR', [{ field: 'isi', message: 'Tulis pesan dulu.' }]);
};
const storeAttachment = async (upload, user, tx) => (upload
  ? (await storeFile({ buffer: upload.buffer, originalName: upload.originalname, category: 'chat', uploadedBy: user.id, extraMimes: CHAT_EXTRA_MIMES }, tx)).id
  : null);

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
// `changed`: thread sudah berubah di pemanggil (mis. baru ditangani), jadi tetap diumumkan walau tanda baca tidak berubah.
async function markRead(thread, field, changed = false) {
  const last = thread.messages.at(-1)?.createdAt;
  if (!last || thread[field] >= last) return changed ? announce(thread) : thread;
  await prisma.messageThread.update({ where: { id: thread.id }, data: { [field]: last } });
  return announce({ ...thread, [field]: last });
}

// Chat yang dibuka akun HRD langsung ditangani (permintaan pengguna 2026-11-13, menggantikan tombol Tandai ditangani).
// Syarat pesan terakhir yang sama menjaga pesan instansi yang masuk tepat saat chat dibuka tetap menunggu HRD.
async function markOpened(thread, user) {
  const { count } = await prisma.$transaction(async (tx) => {
    const result = await tx.messageThread.updateMany({
      where: { id: thread.id, status: 'menunggu_hrd', lastMessageAt: thread.lastMessageAt },
      data: { status: 'ditangani', handledAt: new Date(), handledBy: user.id },
    });
    if (result.count) {
      await audit.log(tx, { entity: 'message_threads', entityId: thread.id, action: 'dibuka_hrd', oldValue: { status: 'menunggu_hrd' }, newValue: { status: 'ditangani' }, userId: user.id });
    }
    return result;
  });
  return count ? prisma.messageThread.findUnique({ where: { id: thread.id }, include: detailInclude }) : null;
}

// Admin punya catatan baca sendiri untuk penandanya, dan tidak dihitung HRD membaca supaya instansi tidak mengira
// pesannya sudah dilihat HRD. Karena itu admin yang membuka chat juga tidak membuatnya ditangani.
export async function get(id, user) {
  const row = await prisma.messageThread.findUnique({ where: { id }, include: detailInclude });
  if (!row) throw notFound();
  const opened = user.role === 'hrd' && row.status === 'menunggu_hrd' ? await markOpened(row, user) : null;
  return markRead(opened ?? row, user.role === 'hrd' ? 'hrdReadAt' : 'adminReadAt', Boolean(opened));
}

const requireSchool = (user) => requireInstitution(user);

// Chat yang punya pesan belum dibaca dari pihak lain, untuk penanda di menu dan toast. Yang dihitung pengirimnya, bukan
// pesannya: dua instansi tetap dua, berapa pun pesannya. Aturannya sama dengan centang: per pihak, dan membandingkan waktu
// pesan dengan waktu baca pihak itu. Admin memakai catatannya sendiri, jadi membuka chat tidak mengurangi jumlah milik HRD.
// Pesan yang sudah dihapus tidak dihitung, supaya penanda hilang bila satu-satunya pesan baru ditarik pengirimnya.
const readAtColumn = (user) => (user.role === 'hrd' ? Prisma.raw('t.hrd_read_at') : Prisma.raw('t.admin_read_at'));
export async function unread(user) {
  const instansi = user.role === 'pemohon';
  if (instansi && !user.schoolId) return { count: 0, latest: null };
  const scope = instansi
    ? Prisma.sql`t.school_id = ${user.schoolId} AND a.role <> 'pemohon' AND (t.instansi_read_at IS NULL OR m.created_at > t.instansi_read_at)`
    : Prisma.sql`t.company_id = ${currentCompanyId() ?? -1} AND a.role = 'pemohon' AND (${readAtColumn(user)} IS NULL OR m.created_at > ${readAtColumn(user)})`;
  const [row] = await prisma.$queryRaw`
    WITH belum AS (
      SELECT m.id, m.thread_id AS "threadId", s.name AS "schoolName", a.name AS "authorName", m.isi, f.original_name AS "fileName", f.mime AS "fileMime", m.created_at
      FROM messages m
      JOIN message_threads t ON t.id = m.thread_id
      JOIN schools s ON s.id = t.school_id
      JOIN users a ON a.id = m.author_id
      LEFT JOIN files f ON f.id = m.file_id
      WHERE ${scope} AND m.deleted_at IS NULL
    )
    SELECT (SELECT COUNT(DISTINCT "threadId") FROM belum)::int AS count, id, "threadId", "schoolName", "authorName", isi, "fileName", "fileMime"
    FROM belum
    ORDER BY created_at DESC, id DESC
    LIMIT 1`;
  if (!row) return { count: 0, latest: null };
  const { count, ...latest } = row;
  return { count, latest };
}

export function subscribe(user, listener) {
  if (user.role !== 'pemohon') return events.subscribeStaff(currentCompanyId(), listener);
  requireSchool(user);
  return events.subscribeSchool(user.schoolId, listener);
}

// Chat milik instansi akun ini. Sebelum pesan pertama, percakapan belum ada: dikembalikan kosong dengan id null.
export async function mine(user) {
  requireSchool(user);
  const row = await prisma.messageThread.findUnique({ where: await myThreadKey(user), include: detailInclude });
  if (row) return markRead(row, 'instansiReadAt');
  return { id: null, status: null, school: await prisma.school.findUnique({ where: { id: user.schoolId }, ...school }), handler: null, messages: [] };
}

export async function send(isi, user, upload) {
  requireSchool(user);
  requireContent(isi, upload);
  return prisma.$transaction(async (tx) => {
    const key = await myThreadKey(user, tx);
    const before = await tx.messageThread.findUnique({ where: key });
    const now = new Date();
    const thread = before
      ? await tx.messageThread.update({ where: { id: before.id }, data: { status: 'menunggu_hrd', lastMessageAt: now } })
      : await tx.messageThread.create({ data: { ...key.schoolId_companyId, lastMessageAt: now, createdAt: now } });
    await tx.message.create({ data: { threadId: thread.id, authorId: user.id, isi, fileId: await storeAttachment(upload, user, tx), createdAt: now } });
    if (!before) await audit.log(tx, { entity: 'message_threads', entityId: thread.id, action: 'create', newValue: { schoolId: thread.schoolId }, userId: user.id });
    return tx.messageThread.findUnique({ where: { id: thread.id }, include: detailInclude });
  }).then(announce);
}

export async function reply(id, isi, user, upload) {
  requireContent(isi, upload);
  return prisma.$transaction(async (tx) => {
    const thread = await tx.messageThread.findUnique({ where: { id } });
    if (!thread) throw notFound();
    const now = new Date();
    await tx.message.create({ data: { threadId: id, authorId: user.id, isi, fileId: await storeAttachment(upload, user, tx), createdAt: now } });
    await tx.messageThread.update({ where: { id }, data: { status: 'ditangani', lastMessageAt: now, handledAt: null, handledBy: null } });
    return tx.messageThread.findUnique({ where: { id }, include: detailInclude });
  }).then(announce);
}

// Balasan yang ditarik membuka lagi pertanyaan instansi, sedangkan pesan instansi yang ditarik tidak perlu lagi ditunggu HRD.
// Tanda ditangani yang lebih baru dari pesan terakhir tetap berlaku.
function statusAfterRemoval(thread, last) {
  const answerable = last?.author.role === 'pemohon';
  const handled = thread.handledAt && thread.handledAt >= last?.createdAt;
  return answerable && !handled ? 'menunggu_hrd' : 'ditangani';
}

// Hanya pengirim yang bisa menghapus pesannya (keputusan pengguna 2026-11-04). Isi dan file dihapus permanen karena fitur ini
// ada untuk salah kirim, jadi audit hanya mencatat nama file, bukan isinya. Barisnya tetap ada untuk tanda "Pesan dihapus".
export async function removeMessage(id, user) {
  let releaseFile = null;
  const thread = await prisma.$transaction(async (tx) => {
    const message = await tx.message.findUnique({ where: { id }, include: { thread: true, file: true } });
    if (!message || (user.role === 'pemohon' && message.thread.schoolId !== user.schoolId)) throw new AppError('Pesan tidak ditemukan.', 404, 'NOT_FOUND');
    if (message.authorId !== user.id) throw new AppError('Hanya pengirim yang bisa menghapus pesan ini.', 403, 'FORBIDDEN');
    const { count } = await tx.message.updateMany({ where: { id, deletedAt: null }, data: { isi: '', fileId: null, deletedAt: new Date() } });
    if (count) {
      if (message.fileId) releaseFile = await purgeFile(message.fileId, tx);
      const last = await tx.message.findFirst({ where: { threadId: message.threadId, deletedAt: null }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: { author } });
      await tx.messageThread.update({ where: { id: message.threadId }, data: { status: statusAfterRemoval(message.thread, last) } });
      await audit.log(tx, { entity: 'messages', entityId: id, action: 'hapus', oldValue: { threadId: message.threadId, fileName: message.file?.originalName ?? null }, userId: user.id });
    }
    return tx.messageThread.findUnique({ where: { id: message.threadId }, include: detailInclude });
  });
  await releaseFile?.();
  return announce(thread);
}

// Sinyal mengetik tidak disimpan dan tidak dicatat: hanya berlaku selama beberapa detik. Instansi yang belum punya chat tidak
// mengumumkan apa pun, karena belum ada percakapan yang bisa dibuka lawan bicara.
const threadKeys = { id: true, schoolId: true, companyId: true };
export async function signalMyTyping(user, active) {
  requireSchool(user);
  const thread = await prisma.messageThread.findUnique({ where: await myThreadKey(user), select: threadKeys });
  if (thread) events.publishTyping(thread, user, active);
}
export async function signalThreadTyping(id, user, active) {
  const thread = await prisma.messageThread.findUnique({ where: { id }, select: threadKeys });
  if (!thread) throw notFound();
  events.publishTyping(thread, user, active);
}
