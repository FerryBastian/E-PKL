import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { mailFrom, mailIsLogOnly, mailTransport } from '../../config/mail.js';
import { prisma } from '../../config/prisma.js';
import { resolveStoredPath } from '../files/files.service.js';

// Lampiran disimpan sebagai id file di payload; isi file dibaca saat dikirim, bukan disalin ke outbox.
async function attachmentsFor(row) {
  const ids = row.payload?.attachments ?? [];
  if (!ids.length) return [];
  const rows = await prisma.file.findMany({ where: { id: { in: ids }, deletedAt: null } });
  if (rows.length !== ids.length) throw new Error('File lampiran tidak ditemukan.');
  return rows.map((f) => ({ filename: f.originalName, path: resolveStoredPath(f.storedPath), contentType: f.mime }));
}

async function sendEmail(row) {
  const attachments = await attachmentsFor(row);
  await mailTransport.sendMail({ from: mailFrom, to: row.recipient, subject: row.subject, text: row.body, html: row.payload?.html, attachments });
  if (mailIsLogOnly) {
    // Mode tanpa SMTP hanya ada di luar produksi; isi dicetak supaya tautan di email bisa dicoba saat pengembangan.
    logger.info('email (tanpa SMTP, tidak benar-benar dikirim)', {
      to: row.recipient, subject: row.subject, ...(env.nodeEnv === 'development' ? { body: row.body } : {}),
    });
  }
}

// Adapter DBIS dibangun di Fase 6. Sampai saat itu baris channel dbis gagal dengan alasan yang terbaca di monitoring.
async function sendDbis() {
  throw new Error('Channel DBIS belum tersedia.');
}

export const channels = { email: sendEmail, dbis: sendDbis };
