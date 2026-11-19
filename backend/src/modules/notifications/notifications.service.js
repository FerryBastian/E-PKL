import { setTimeout as sleep } from 'node:timers/promises';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../utils/app-error.js';
import { currentCompanyId } from '../../utils/company-context.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { channels } from './notifications.channels.js';
import * as repository from './notifications.repository.js';
import { render, toWhatsappText } from './notifications.templates.js';

export const MAX_ATTEMPTS = 3;
// Jeda sebelum percobaan ke-2 dan ke-3.
const RETRY_DELAYS_MINUTES = [1, 5];

// Saklar MESSAGING_PAUSED (2026-11-18): email dan WhatsApp dicatat berstatus `ditahan` dan tidak dikirim. DBIS tidak
// termasuk, karena pemberitahuannya masuk ke sistem internal, bukan ke kotak masuk atau WhatsApp orang.
const PAUSABLE = new Set(['email', 'whatsapp']);
export const PAUSED_NOTE = 'Pengiriman email dan WhatsApp sedang dimatikan sementara.';
const held = (channel) => env.messagingPaused && PAUSABLE.has(channel);
const holdFields = (channel) => (held(channel) ? { status: 'ditahan', lastError: PAUSED_NOTE } : {});
const assertNotPaused = () => {
  if (env.messagingPaused) throw new AppError(`${PAUSED_NOTE} Pesan tidak dikirim.`, 409, 'MESSAGING_PAUSED');
};

// Email uji coba memeriksa SMTP untuk alamat sembarang, bukan pemberitahuan bagi pemilik alamat itu. Tautan cek status,
// sertifikat siap, dan surat dari halaman Surat cukup lewat email (permintaan pengguna 2026-11-19): perlu disimpan, tetapi
// tidak mendesak, jadi WhatsApp disisakan untuk pesan yang menuntut tindakan atau kehadiran.
const NOT_FOR_WHATSAPP = new Set(['uji-coba', 'tautan-status', 'sertifikat-siap', 'surat-umum']);

// WhatsApp mendampingi email, bukan menggantikannya: penerima tanpa nomor tetap mendapat emailnya. Setiap lampiran menjadi
// baris sendiri, supaya kegagalan mengirim file tidak membuat teksnya terkirim dua kali saat dicoba ulang.
async function enqueueWhatsapp(db, { recipient, subject, text, template, sensitive, attachments, ...related }) {
  if (!env.whatsapp.baseUrl || NOT_FOR_WHATSAPP.has(template)) return;
  const number = await repository.findWhatsappNumber(db, recipient);
  if (!number) return;
  const row = { channel: 'whatsapp', recipient: number, subject, ...related };
  await repository.create(db, { ...row, ...holdFields('whatsapp'), body: toWhatsappText(subject, text), payload: { template, sensitive, attachments: [] } });
  for (const id of attachments) {
    await repository.create(db, { ...row, ...holdFields('whatsapp'), body: subject, payload: { template, sensitive, attachments: [id] } });
  }
}

// Perusahaan pengirim pesan diambil dari konteks perusahaan aktif (permintaan HRD, job per perusahaan, atau pengajuan ke
// lowongan perusahaan itu). Pesan tanpa konteks (mis. lupa kata sandi) tidak menyebut perusahaan.
const companyNames = new Map();
async function messageCompany(db) {
  const id = currentCompanyId();
  if (!id) return null;
  if (!companyNames.has(id)) companyNames.set(id, await db.company.findUnique({ where: { id }, select: { nama: true, namaSingkat: true } }));
  return companyNames.get(id);
}

// Panggil dengan `tx` dari transaksi bisnis supaya notifikasi hanya tercatat jika perubahan datanya tersimpan.
// `sensitive` untuk pesan berisi tautan token: isinya dihapus dari outbox setelah terkirim.
export async function enqueue(db, {
  channel = 'email', recipient, template, data = {}, relatedType = null, relatedId = null, createdBy = null, sensitive = false, attachments = [],
}) {
  // Peserta hasil impor sheet bisa belum punya email; tanpa penerima tidak ada yang diantrekan.
  if (!recipient) return null;
  const company = await messageCompany(db);
  // `perusahaan` dan `perusahaanSingkat` tersedia untuk semua template; isian dari pemanggil tetap didahulukan.
  const { subject, text, html } = render(template, {
    perusahaan: company?.nama ?? 'perusahaan', perusahaanSingkat: company?.namaSingkat ?? company?.nama ?? 'perusahaan', ...data,
  }, { company });
  const related = { relatedType, relatedId, createdBy };
  const row = await repository.create(db, {
    channel, recipient, subject, body: channel === 'whatsapp' ? toWhatsappText(subject, text) : text, payload: { template, html, sensitive, attachments }, ...related,
    ...holdFields(channel),
  });
  if (channel === 'email') await enqueueWhatsapp(db, { recipient, subject, text, template, sensitive, attachments, ...related });
  return row;
}

export async function processOutbox({ limit = 20 } = {}) {
  // Hasil klaim tidak berurutan; tanpa diurutkan, lampiran WhatsApp bisa tiba sebelum teks pengantarnya.
  const rows = (await repository.claimDue(limit)).sort((a, b) => a.id - b.id);
  const result = { sent: 0, retried: 0, failed: 0 };
  for (const row of rows) {
    // Pesan yang sudah menunggu sebelum saklar dinyalakan ikut ditahan, tanpa menghabiskan jatah percobaan.
    if (held(row.channel)) {
      await repository.markHeld(row.id, PAUSED_NOTE);
      result.held = (result.held ?? 0) + 1;
      continue;
    }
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
    if (row.channel === 'whatsapp') await sleep(env.whatsapp.delayMs * (1 + Math.random()));
  }
  return result;
}

export async function list(query) {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.channel) where.channel = query.channel;
  if (query.search) where.OR = [{ recipient: { contains: query.search, mode: 'insensitive' } }, { subject: { contains: query.search, mode: 'insensitive' } }];
  const [items, total] = await repository.findMany(where, toPrismaPage(query));
  return { items, meta: { ...pageMeta(query, total), pengirimanDimatikan: env.messagingPaused } };
}

export async function retry(id) {
  const row = await repository.findById(id);
  if (!row) throw new AppError('Notifikasi tidak ditemukan.', 404, 'NOT_FOUND');
  if (!['failed', 'ditahan'].includes(row.status)) throw new AppError('Hanya notifikasi berstatus Gagal atau Ditahan yang bisa dikirim ulang.', 409, 'INVALID_STATE');
  if (held(row.channel)) assertNotPaused();
  return repository.resetForRetry(id);
}

export function sendTestEmail(recipient, user) {
  assertNotPaused();
  return enqueue(prisma, { recipient, template: 'uji-coba', data: { senderName: user.name }, relatedType: 'test', createdBy: user.id });
}

export function sendTestWhatsapp(recipient, user) {
  assertNotPaused();
  if (!env.whatsapp.baseUrl) throw new AppError('Pengiriman WhatsApp belum diaktifkan. Atur GOWA_BASE_URL di server lalu mulai ulang backend.', 409, 'NOT_CONFIGURED');
  return enqueue(prisma, {
    channel: 'whatsapp', recipient, template: 'uji-coba-whatsapp', data: { senderName: user.name }, relatedType: 'test', createdBy: user.id,
  });
}
