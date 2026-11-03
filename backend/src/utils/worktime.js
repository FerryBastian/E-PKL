import { addDays } from './dates.js';

// Acuan hari kerja PKL (workflow bagian 10): Senin–Jumat 7 jam (shift 08.00–16.00 atau 16.00–00.00), Sabtu 5 jam
// (08.00–14.00 atau 14.00–20.00), Minggu libur. Jam mulai/selesai di sini untuk shift pertama.
export function scheduleOf(date) {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  if (dow === 0) return null;
  return dow === 6 ? { mulai: 8 * 60, selesai: 14 * 60, worktimeMenit: 5 * 60 } : { mulai: 8 * 60, selesai: 16 * 60, worktimeMenit: 7 * 60 };
}

// Total worktime terjadwal dari `from` sampai `to` (inklusif); 0 bila rentangnya kosong.
export function scheduledMinutes(from, to) {
  let total = 0;
  for (let date = from; date <= to; date = addDays(date, 1)) total += scheduleOf(date)?.worktimeMenit ?? 0;
  return total;
}
