// Periode cut-off (instruksi 7.5): periode bernama bulan akhir. Contoh periode Februari 2026 = 26 Jan 2026 sampai 25 Feb 2026.
// Semua tanggal berupa string "YYYY-MM-DD"; hari awal dan akhir diambil dari settings oleh pemanggil.

const pad = (n) => String(n).padStart(2, '0');
const lastDay = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
// Hari yang melewati akhir bulan (mis. 31 di bulan 30 hari) dipotong ke hari terakhir bulan itu.
const clampDate = (year, month, day) => `${year}-${pad(month)}-${pad(Math.min(day, lastDay(year, month)))}`;

export function getCutoffRange(year, month, startDay = 26, endDay = 25) {
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return { start: clampDate(prevYear, prevMonth, startDay), end: clampDate(year, month, endDay) };
}

export function getCutoffPeriodOf(date, startDay = 26) {
  let year = Number(date.slice(0, 4));
  let month = Number(date.slice(5, 7));
  if (Number(date.slice(8, 10)) >= startDay) {
    month += 1;
    if (month === 13) { month = 1; year += 1; }
  }
  return { year, month };
}
