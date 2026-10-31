import { prisma } from '../../config/prisma.js';

const listSelect = {
  id: true, channel: true, recipient: true, subject: true, status: true, attempts: true, lastError: true,
  relatedType: true, relatedId: true, nextAttemptAt: true, sentAt: true, createdAt: true, updatedAt: true,
};

export const create = (db, data) => db.notificationOutbox.create({ data, select: listSelect });
export const findById = (id) => prisma.notificationOutbox.findUnique({ where: { id }, select: listSelect });

// Isi email tidak ikut dikirim ke daftar karena bisa memuat tautan token.
export const findMany = (where, page) => prisma.$transaction([
  prisma.notificationOutbox.findMany({ where, ...page, select: listSelect }),
  prisma.notificationOutbox.count({ where }),
]);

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
