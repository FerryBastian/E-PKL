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

// noOverlap: putaran berikutnya dilewati jika putaran sebelumnya belum selesai.
const schedule = (name, expression, task) => cron.schedule(expression, async () => {
  try {
    const result = await task();
    if (result && Object.values(result).some(Boolean)) logger.info(`job ${name}`, result);
  } catch (error) {
    logger.error(`job ${name} failed`, { error: error.message, stack: error.stack });
  }
}, { name, timezone: env.appTimezone, noOverlap: true });

export function startJobs() {
  if (!env.jobsEnabled) return [];
  return [
    schedule('notification-outbox', '* * * * *', () => processOutbox()),
    schedule('mou-expire', '5 0 * * *', perCompany(() => expireOverdue())),
    schedule('mou-reminder', '0 7 * * *', perCompany(() => sendMouExpiryReminders())),
    schedule('participant-status', '10 0 * * *', perCompany(() => updateDailyStatuses())),
    schedule('routine-reminder', '5 7 * * *', perCompany(() => sendRoutineReminders())),
    schedule('evaluation-reminder', '10 7 * * *', perCompany(() => sendEvaluationReminders())),
    schedule('rolling-apply', '15 0 * * *', perCompany(() => applyDueRollings())),
  ];
}
