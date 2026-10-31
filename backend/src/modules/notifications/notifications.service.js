import { prisma } from '../../config/prisma.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../utils/app-error.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { channels } from './notifications.channels.js';
import * as repository from './notifications.repository.js';
import { render } from './notifications.templates.js';

export const MAX_ATTEMPTS = 3;
// Jeda sebelum percobaan ke-2 dan ke-3.
const RETRY_DELAYS_MINUTES = [1, 5];

// Panggil dengan `tx` dari transaksi bisnis supaya notifikasi hanya tercatat jika perubahan datanya tersimpan.
// `sensitive` untuk email berisi tautan token: isinya dihapus dari outbox setelah terkirim.
export function enqueue(db, {
  channel = 'email', recipient, template, data = {}, relatedType = null, relatedId = null, createdBy = null, sensitive = false, attachments = [],
}) {
  const { subject, text, html } = render(template, data);
  return repository.create(db, {
    channel, recipient, subject, body: text, payload: { template, html, sensitive, attachments }, relatedType, relatedId, createdBy,
  });
}

export async function processOutbox({ limit = 20 } = {}) {
  const rows = await repository.claimDue(limit);
  const result = { sent: 0, retried: 0, failed: 0 };
  for (const row of rows) {
    const attempts = row.attempts + 1;
    try {
      const send = channels[row.channel];
      if (!send) throw new Error(`Channel tidak dikenal: ${row.channel}`);
      await send(row);
      await repository.markSent(row.id, attempts, Boolean(row.payload?.sensitive));
      result.sent += 1;
    } catch (error) {
      const finalAttempt = attempts >= MAX_ATTEMPTS;
      const delay = RETRY_DELAYS_MINUTES[attempts - 1] ?? RETRY_DELAYS_MINUTES.at(-1);
      await repository.markFailedAttempt(row.id, {
        attempts,
        status: finalAttempt ? 'failed' : 'pending',
        lastError: String(error?.message || error).slice(0, 1000),
        nextAttemptAt: new Date(Date.now() + delay * 60 * 1000),
      });
      logger.warn('notification send failed', { id: row.id, channel: row.channel, attempts, finalAttempt, error: error?.message });
      result[finalAttempt ? 'failed' : 'retried'] += 1;
    }
  }
  return result;
}

export async function list(query) {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.channel) where.channel = query.channel;
  if (query.search) where.OR = [{ recipient: { contains: query.search, mode: 'insensitive' } }, { subject: { contains: query.search, mode: 'insensitive' } }];
  const [items, total] = await repository.findMany(where, toPrismaPage(query));
  return { items, meta: pageMeta(query, total) };
}

export async function retry(id) {
  const row = await repository.findById(id);
  if (!row) throw new AppError('Notifikasi tidak ditemukan.', 404, 'NOT_FOUND');
  if (row.status !== 'failed') throw new AppError('Hanya notifikasi berstatus Gagal yang bisa dikirim ulang.', 409, 'INVALID_STATE');
  return repository.resetForRetry(id);
}

export const sendTestEmail = (recipient, user) => enqueue(prisma, {
  recipient, template: 'uji-coba', data: { senderName: user.name }, relatedType: 'test', createdBy: user.id,
});
