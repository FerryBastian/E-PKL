import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { mailFrom, mailIsLogOnly, mailTransport } from '../../config/mail.js';

async function sendEmail(row) {
  await mailTransport.sendMail({ from: mailFrom, to: row.recipient, subject: row.subject, text: row.body, html: row.payload?.html });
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
