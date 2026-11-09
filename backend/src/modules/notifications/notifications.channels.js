import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { mailFrom, mailIsLogOnly, mailTransport } from '../../config/mail.js';
import { prisma } from '../../config/prisma.js';
import * as dbis from '../dbis/dbis.service.js';
import { resolveStoredPath } from '../files/files.service.js';
import * as gowa from './gowa.client.js';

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

async function sendDbis(row) {
  await dbis.sendNotification(prisma, { email: row.recipient, title: row.subject, body: row.body, outboxId: row.id });
}

// Satu baris outbox berisi teks atau satu lampiran, supaya coba ulang tidak mengirim ulang yang sudah sampai.
async function sendWhatsapp(row) {
  const [file] = await attachmentsFor(row);
  if (file) await gowa.sendFile({ number: row.recipient, caption: row.body, file });
  else await gowa.sendText({ number: row.recipient, message: row.body });
}

export const channels = { email: sendEmail, dbis: sendDbis, whatsapp: sendWhatsapp };
