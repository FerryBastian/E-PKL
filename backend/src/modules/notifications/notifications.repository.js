import { prisma } from '../../config/prisma.js';
import { toWhatsappNumber } from '../../utils/phone.js';

const listSelect = {
  id: true, channel: true, recipient: true, subject: true, status: true, attempts: true, lastError: true,
  relatedType: true, relatedId: true, nextAttemptAt: true, sentAt: true, createdAt: true, updatedAt: true,
};

// Notifikasi ditujukan ke email, jadi nomor WhatsApp dicari dari data pemilik email itu, berurutan dari nomor pribadi
// sampai nomor kontak. Nomor kantor dilewati karena tidak punya WhatsApp. Nomor dari pengajuan terbaru mendahului kontak
// instansi, karena pengaju dari satu instansi bisa berganti orang, sedangkan kontak instansi diisi HRD dan bisa sudah lama.
export async function findWhatsappNumber(db, email) {
  const match = { equals: email, mode: 'insensitive' };
  const latest = { orderBy: { id: 'desc' } };
  const user = await db.user.findFirst({ where: { email: match }, select: { phone: true, school: { select: { contactPhone: true } } } });
  const sources = [
    () => user?.phone,
    async () => (await db.participant.findFirst({ where: { email: match, phone: { not: null } }, select: { phone: true }, ...latest }))?.phone,
    async () => (await db.applicationStudent.findFirst({ where: { email: match }, select: { phone: true }, ...latest }))?.phone,
    async () => (await db.application.findFirst({ where: { contactEmail: match }, select: { contactPhone: true }, ...latest }))?.contactPhone,
    () => user?.school?.contactPhone,
    async () => (await db.school.findFirst({ where: { contactEmail: match, contactPhone: { not: null } }, select: { contactPhone: true }, ...latest }))?.contactPhone,
  ];
  for (const source of sources) {
    const number = toWhatsappNumber(await source());
    if (number) return number;
  }
  return null;
}

export const create = (db, data) => db.notificationOutbox.create({ data, select: listSelect });
export const findById = (id) => prisma.notificationOutbox.findUnique({ where: { id }, select: listSelect });

// Isi email tidak ikut dikirim ke daftar karena bisa memuat tautan token.
export const findMany = (where, page) => prisma.$transaction([
  prisma.notificationOutbox.findMany({ where, ...page, select: listSelect }),
  prisma.notificationOutbox.count({ where }),
]);

// Ditahan karena saklar MESSAGING_PAUSED: keluar dari antrean tanpa menambah percobaan.
export const markHeld = (id, note) => prisma.notificationOutbox.update({ where: { id }, data: { status: 'ditahan', lastError: note } });

export const resetForRetry = (id) => prisma.notificationOutbox.update({
  where: { id },
  data: { status: 'pending', attempts: 0, nextAttemptAt: new Date() },
  select: listSelect,
});

// Klaim batch dengan SKIP LOCKED dan sewa 5 menit: worker lain tidak mengambil baris yang sama,
// dan baris yang tertinggal karena proses mati akan diambil lagi setelah sewa habis.
export const claimDue = (limit) => prisma.$queryRaw`
  UPDATE notification_outbox
  SET next_attempt_at = now() + interval '5 minutes', updated_at = now()
  WHERE id IN (
    SELECT id FROM notification_outbox
    WHERE status = 'pending' AND next_attempt_at <= now()
    ORDER BY id
    LIMIT ${limit}
    FOR UPDATE SKIP LOCKED
  )
  RETURNING id, channel::text AS channel, recipient, subject, body, payload, attempts`;

export const markSent = (id, attempts, wipeBody) => prisma.notificationOutbox.update({
  where: { id },
  data: {
    status: 'sent', attempts, sentAt: new Date(), lastError: null,
    ...(wipeBody ? { body: '[isi disamarkan setelah terkirim]', payload: { sensitive: true } } : {}),
  },
});

export const markFailedAttempt = (id, { attempts, status, lastError, nextAttemptAt }) => prisma.notificationOutbox.update({
  where: { id },
  data: { attempts, status, lastError, nextAttemptAt },
});
