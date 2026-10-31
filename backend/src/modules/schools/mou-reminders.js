import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { prisma } from '../../config/prisma.js';
import { addDays, daysBetween, today } from '../../utils/dates.js';
import * as notifications from '../notifications/notifications.service.js';
import * as reminders from '../notifications/reminders.repository.js';
import * as settings from '../references/settings.service.js';
import * as users from '../users/users.repository.js';
import * as repository from './mou.repository.js';

const formatDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

// Pengingat MOU hampir habis ke semua HRD aktif (instruksi 7.6a). Tiap MOU diingatkan sekali per ambang
// (bawaan H-90, H-60, H-30). Jika job sempat mati, hanya ambang terdekat yang dikirim, bukan semuanya sekaligus.
export async function sendMouExpiryReminders(date = today()) {
  const thresholds = [...await settings.get('mou_reminder_days')].sort((a, b) => a - b);
  const candidates = (await repository.findActiveEndingBetween(date, addDays(date, thresholds.at(-1))))
    .map((mou) => {
      const daysLeft = daysBetween(date, mou.tanggalBerakhir);
      const threshold = thresholds.find((d) => daysLeft <= d);
      return { mou, daysLeft, scheduledFor: addDays(mou.tanggalBerakhir, -threshold) };
    });
  if (!candidates.length) return { reminded: 0 };

  const recipients = await users.findActiveByRole('hrd');
  if (!recipients.length) {
    logger.warn('MOU reminder skipped: no active HRD account');
    return { reminded: 0 };
  }

  return prisma.$transaction(async (tx) => {
    const due = [];
    for (const candidate of candidates) {
      if (await reminders.claim('mou_berakhir', candidate.mou.id, candidate.scheduledFor, tx)) due.push(candidate);
    }
    if (!due.length) return { reminded: 0 };
    const daftar = due
      .map(({ mou, daysLeft }) => `- ${mou.school.name}, MOU ${mou.nomor}: berakhir ${formatDate(mou.tanggalBerakhir)} (${daysLeft} hari lagi)`)
      .join('\n');
    for (const hrd of recipients) {
      await notifications.enqueue(tx, {
        recipient: hrd.email,
        template: 'mou-akan-berakhir',
        data: { name: hrd.name, jumlah: due.length, daftar, url: `${env.appBaseUrl}/sekolah?mou=akan_berakhir` },
        relatedType: 'mou_reminder',
      });
    }
    return { reminded: due.length };
  });
}
