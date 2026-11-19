import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { prisma } from '../../config/prisma.js';
import { addDays, daysBetween, fromDateString, toDateString, today } from '../../utils/dates.js';
import * as audit from '../audit/audit.service.js';
import { status as dbisStatus } from '../dbis/dbis.service.js';
import * as inbox from '../notifications/inbox.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as reminders from '../notifications/reminders.repository.js';
import * as settings from '../references/settings.service.js';
import * as repository from './participants.repository.js';

// Job harian instruksi 6.3: Siap Mulai → Aktif pada tanggal masuk, Aktif → Selesai setelah tanggal selesai.
export async function updateDailyStatuses(date = today()) {
  const result = { aktif: 0, selesai: 0 };
  const moves = [
    { from: 'siap_mulai', to: 'aktif', where: { tanggalMasuk: { lte: fromDateString(date) } }, reason: 'Tanggal masuk PKL (otomatis).' },
    { from: 'aktif', to: 'selesai', where: { tanggalSelesai: { lt: fromDateString(date) } }, reason: 'Tanggal selesai PKL terlewati (otomatis).' },
  ];
  for (const move of moves) {
    const rows = await repository.findIdsForDailyStatus(move.from, move.where);
    for (const { id } of rows) {
      await prisma.$transaction(async (tx) => {
        const { count } = await repository.updateStatusIf(id, move.from, { status: move.to }, tx);
        if (!count) return;
        await audit.log(tx, { entity: 'participants', entityId: id, action: 'status', oldValue: { status: move.from }, newValue: { status: move.to }, reason: move.reason });
        result[move.to] += 1;
      });
    }
  }
  return result;
}

const shortDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));

// Pengingat kebutuhan rutin H-30 (instruksi 7.6a, pengaturan reminder_days_before_end): rentang BETWEEN supaya tidak terlewat bila job sempat mati,
// satu pesan per PIC, dicegah ganda oleh reminder_logs, dan kebutuhan tambahan tidak diingatkan. PIC diingatkan lewat
// notifikasi aplikasi sejak 2026-11-19, bukan email; DBIS tetap dikirim bila adapternya mendukung.
export async function sendRoutineReminders(date = today()) {
  const days = await settings.get('reminder_days_before_end');
  const rows = await repository.findRoutineEnding(date, addDays(date, days));
  const byPic = new Map();
  for (const row of rows) {
    const pic = row.request.pic;
    if (!pic.isActive) {
      logger.warn('routine reminder skipped: inactive PIC', { participantId: row.id, picId: pic.id });
      continue;
    }
    if (!byPic.has(pic.id)) byPic.set(pic.id, { pic, items: [] });
    byPic.get(pic.id).items.push(row);
  }
  let reminded = 0;
  for (const { pic, items } of byPic.values()) {
    await prisma.$transaction(async (tx) => {
      const due = [];
      for (const item of items) {
        const end = toDateString(item.tanggalSelesai);
        if (await reminders.claim('kebutuhan_rutin', item.id, addDays(end, -days), tx)) due.push({ ...item, end });
      }
      if (!due.length) return;
      const daftar = due.map((p) => `- ${p.nama} (${p.kodePeserta}), selesai ${shortDate(p.end)}, ${daysBetween(date, p.end)} hari lagi`).join('\n');
      await inbox.notify(tx, {
        recipients: [pic], jenis: 'pengingat-kebutuhan', judul: `${due.length} peserta di ${due[0].division.name} segera selesai`,
        isi: `${inbox.nameList(due.map((p) => `${p.nama} (${shortDate(p.end)})`))}. Ajukan kebutuhan PKL baru supaya pengganti bisa direkrut tepat waktu.`,
        tautan: '/kebutuhan/baru', relatedType: 'routine_reminder',
      });
      if (dbisStatus().supportsNotifications) {
        await notifications.enqueue(tx, {
          channel: 'dbis', recipient: pic.email, template: 'pengingat-kebutuhan',
          data: { name: pic.name, jumlah: due.length, divisi: due[0].division.name, daftar, url: `${env.appBaseUrl}/kebutuhan/baru` },
          relatedType: 'routine_reminder',
        });
      }
      reminded += due.length;
    });
  }
  return { reminded };
}
