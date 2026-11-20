import cron from 'node-cron';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { runWithCompany } from '../utils/company-context.js';
import { listActive } from '../modules/companies/companies.service.js';
import { processOutbox } from '../modules/notifications/notifications.service.js';
import { sendRoutineReminders, updateDailyStatuses } from '../modules/participants/participant-jobs.js';
import { sendMouExpiryReminders } from '../modules/schools/mou-reminders.js';
import { sendEvaluationReminders } from '../modules/evaluations/evaluations.service.js';
import { applyDueRollings } from '../modules/placement-changes/placement-changes.service.js';
import { detectPlacementAnomalies } from '../modules/placement-changes/anomalies.service.js';
import { endReturnedParticipants } from '../modules/nurturings/nurturings.service.js';
import { expireOverdue } from '../modules/schools/mou.service.js';

// Job yang menyangkut data perusahaan dijalankan sekali per perusahaan aktif, supaya kueri dan penerima notifikasinya
// (mis. HRD) mengikuti perusahaan itu (docs/multi-perusahaan.md). Hasil angka dijumlahkan untuk log.
const perCompany = (task) => async () => {
  const total = {};
  for (const company of await listActive()) {
    const result = await runWithCompany(company.id, task);
    for (const [key, value] of Object.entries(result ?? {})) total[key] = typeof value === 'number' ? (total[key] ?? 0) + value : value;
  }
  return total;
};

const run = (name, task) => async () => {
  try {
    const result = await task();
    if (result && Object.values(result).some(Boolean)) logger.info(`job ${name}`, result);
  } catch (error) {
    logger.error(`job ${name} failed`, { error: error.message, stack: error.stack });
  }
};
// noOverlap: putaran berikutnya dilewati jika putaran sebelumnya belum selesai.
const schedule = (name, expression, task) => cron.schedule(expression, run(name, task), { name, timezone: env.appTimezone, noOverlap: true });

// Job harian yang aman diulang (hasilnya bergantung tanggal hari ini, bukan jumlah putaran) juga dijalankan sekali saat
// server menyala (2026-11-12): bila server mati pada jam jadwalnya, status peserta, MOU kedaluwarsa, dan rolling yang
// tanggal efektifnya sudah tiba tidak menunggu sampai besok. Pengingat email tidak ikut supaya tidak terkirim ganda.
export const CATCH_UP = {
  'participant-status': perCompany(() => updateDailyStatuses()),
  'mou-expire': perCompany(() => expireOverdue()),
  'rolling-apply': perCompany(() => applyDueRollings()),
};
// Hanya saat menyala: nurturing Dikembalikan yang tercatat sebelum hasil itu mengakhiri PKL (2026-11-12). Hasil baru
// langsung mengakhiri PKL saat dicatat, jadi tidak perlu dijadwalkan harian.
const STARTUP_ONLY = { 'nurturing-dikembalikan': perCompany(() => endReturnedParticipants()) };
export async function catchUpDailyJobs() {
  for (const [name, task] of Object.entries({ ...CATCH_UP, ...STARTUP_ONLY })) await run(name, task)();
}

export function startJobs() {
  if (!env.jobsEnabled) return [];
  catchUpDailyJobs();
  return [
    schedule('notification-outbox', '* * * * *', () => processOutbox()),
    schedule('mou-expire', '5 0 * * *', CATCH_UP['mou-expire']),
    schedule('mou-reminder', '0 7 * * *', perCompany(() => sendMouExpiryReminders())),
    schedule('participant-status', '10 0 * * *', CATCH_UP['participant-status']),
    schedule('routine-reminder', '5 7 * * *', perCompany(() => sendRoutineReminders())),
    schedule('evaluation-reminder', '10 7 * * *', perCompany(() => sendEvaluationReminders())),
    schedule('rolling-apply', '15 0 * * *', CATCH_UP['rolling-apply']),
    // Setelah absensi hari sebelumnya lengkap di DBIS (2026-11-20).
    schedule('anomali-penempatan', '30 6 * * *', perCompany(() => detectPlacementAnomalies())),
  ];
}
