import cron from 'node-cron';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { processOutbox } from '../modules/notifications/notifications.service.js';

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
  return [schedule('notification-outbox', '* * * * *', () => processOutbox())];
}
