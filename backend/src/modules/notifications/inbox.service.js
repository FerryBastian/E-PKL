import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { currentCompanyId } from '../../utils/company-context.js';

// Notifikasi di dalam aplikasi (lonceng di bilah atas, permintaan pengguna 2026-11-19). Pemberitahuan antarpihak yang
// bisa dibaca saat penerimanya masuk (HRD, Divisi, admin, dan akun instansi) tidak lagi lewat email atau WhatsApp.
// Pemanggil menulisnya di transaksi bisnis yang sama, seperti outbox.

const PAGE_SIZE = 30;
const MAX_TEXT = 1000;

// Alasan yang diketik pengguna sering sudah diakhiri titik; titik ganda ("belum ada.. Unggah") dirapikan (audit 2026-11-19).
const tidy = (text) => String(text).replace(/([.!?])\.+/g, '$1');
const clip = (raw) => {
  const text = tidy(raw);
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text;
};

// `recipients`: akun ({ id }) atau id akun. Penerima ganda dan `exceptUserId` (pelaku peristiwa) dilewati, karena orang
// yang menekan tombolnya sendiri tidak perlu diberi tahu.
export async function notify(db, { recipients, jenis, judul, isi, tautan, relatedType = null, relatedId = null, exceptUserId = null }) {
  const ids = [...new Set(recipients.filter(Boolean).map((r) => (typeof r === 'object' ? r.id : r)))].filter((id) => id && id !== exceptUserId);
  if (!ids.length) return 0;
  const companyId = currentCompanyId();
  const { count } = await db.inboxNotification.createMany({
    data: ids.map((userId) => ({ userId, jenis, judul: clip(judul), isi: clip(isi), tautan, relatedType, relatedId, companyId })),
  });
  return count;
}

// Untuk peristiwa yang cukup diberitahukan sekali (mis. instansi baru per perusahaan).
export async function alreadyNotified(db, { jenis, relatedType, relatedId }) {
  const companyId = currentCompanyId();
  const row = await db.inboxNotification.findFirst({ where: { jenis, relatedType, relatedId, companyId }, select: { id: true } });
  return Boolean(row);
}

// Tanggal tanpa jam ("19 November 2026"); menerima Date (kolom DATE dari Prisma) atau string "YYYY-MM-DD".
export function tanggal(value) {
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00Z`);
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

// Daftar menyebut sampai tiga nama, sisanya dijumlah, supaya isi notifikasi tetap pendek.
export function nameList(names) {
  if (names.length <= 3) return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} dan ${names.at(-1)}`;
  return `${names.slice(0, 3).join(', ')}, dan ${names.length - 3} lainnya`;
}

const listSelect = {
  id: true, jenis: true, judul: true, isi: true, tautan: true, readAt: true, createdAt: true,
  company: { select: { kode: true, namaSingkat: true } },
};

const unreadCount = (userId) => prisma.inboxNotification.count({ where: { userId, readAt: null } });

// Halaman berikutnya diminta dengan id terakhir yang sudah tampil (`sebelum`), karena notifikasi baru bisa masuk di atas.
export async function list(user, { sebelum } = {}) {
  const rows = await prisma.inboxNotification.findMany({
    where: { userId: user.id, ...(sebelum ? { id: { lt: sebelum } } : {}) },
    orderBy: { id: 'desc' },
    take: PAGE_SIZE + 1,
    select: listSelect,
  });
  return {
    items: rows.slice(0, PAGE_SIZE).map(({ company, ...row }) => ({ ...row, perusahaan: company })),
    adaLagi: rows.length > PAGE_SIZE,
    belumDibaca: await unreadCount(user.id),
  };
}

export async function unread(user) {
  return { belumDibaca: await unreadCount(user.id) };
}

export async function markRead(id, user) {
  const { count } = await prisma.inboxNotification.updateMany({ where: { id, userId: user.id, readAt: null }, data: { readAt: new Date() } });
  if (!count && !await prisma.inboxNotification.count({ where: { id, userId: user.id } })) {
    throw new AppError('Notifikasi tidak ditemukan.', 404, 'NOT_FOUND');
  }
  return unread(user);
}

export async function markAllRead(user) {
  await prisma.inboxNotification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  return unread(user);
}
