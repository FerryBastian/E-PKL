const TIME_ZONE = 'Asia/Jakarta';
const dateOnly = /^\d{4}-\d{2}-\d{2}$/;

// Tanggal PKL dikirim API sebagai "YYYY-MM-DD" (tanggal kalender); dibaca sebagai UTC supaya tidak bergeser sehari.
function toDate(value) {
  if (value instanceof Date) return { date: value, timeZone: TIME_ZONE };
  if (dateOnly.test(value)) return { date: new Date(`${value}T00:00:00Z`), timeZone: 'UTC' };
  return { date: new Date(value), timeZone: TIME_ZONE };
}

function format(value, options) {
  if (value === null || value === undefined || value === '') return '';
  const { date, timeZone } = toDate(value);
  return new Intl.DateTimeFormat('id-ID', { timeZone, ...options }).format(date);
}

// 26 Jan 2026
export const formatDate = (value) => format(value, { day: 'numeric', month: 'short', year: 'numeric' });
// November 2026, dari nilai input bulan (2026-11).
export const formatMonth = (value) => (value ? format(`${value}-15`, { month: 'long', year: 'numeric' }) : '');
// Senin, 26 Januari 2026
export const formatDateLong = (value) => format(value, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
// 08.00 WIB
export const formatTime = (value) => (value ? `${format(value, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} WIB` : '');
// 26 Jan 2026, 08.00 WIB
export const formatDateTime = (value) => (value ? `${formatDate(value)}, ${formatTime(value)}` : '');
// Waktu notifikasi: "Baru saja", "5 menit lalu", "3 jam lalu"; lewat sehari memakai tanggal dan jam.
export function formatAgo(value, now = new Date()) {
  if (!value) return '';
  const minutes = Math.floor((now - new Date(value)) / 60000);
  if (minutes < 1) return 'Baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} jam lalu`;
  return formatDateTime(value);
}
// 08.00, tanpa WIB (jam di gelembung pesan)
export const formatClock = (value) => format(value, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
// Tanggal kalender waktu itu di zona perusahaan (YYYY-MM-DD), untuk mengelompokkan per hari dan dibandingkan dengan today().
export const dateKey = (value) => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));

export const formatNumber = (value) => new Intl.NumberFormat('id-ID').format(value);

// •••• 1234
export const maskAccount = (value) => (value ? `•••• ${String(value).slice(-4)}` : '');

// 26 Jan 2026 sampai 25 Jul 2026; kosong jika salah satu tanggal belum diisi.
export const formatPeriod = (start, end) => (start && end ? `${formatDate(start)} sampai ${formatDate(end)}` : '');

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
// Februari 2026 (26 Jan – 25 Feb), format periode cut-off di DESIGN.md bagian 3.
export function formatCutoffPeriod(period, start, end) {
  const [year, month] = period.split('-').map(Number);
  const short = (value) => format(value, { day: 'numeric', month: 'short' });
  return `${MONTHS[month - 1]} ${year} (${short(start)} – ${short(end)})`;
}
