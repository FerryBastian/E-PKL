import { env } from '../config/env.js';

// Tanggal PKL dan MOU diperlakukan sebagai string "YYYY-MM-DD" (instruksi bagian 3 butir 2).
// Prisma membaca kolom @db.Date sebagai Date pukul 00.00 UTC, jadi konversinya memakai bagian UTC.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isDateString = (value) => typeof value === 'string' && DATE_RE.test(value)
  && !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())
  && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

export const toDateString = (date) => (date ? date.toISOString().slice(0, 10) : null);
export const fromDateString = (value) => (value ? new Date(`${value}T00:00:00Z`) : null);

// "Hari ini" menurut zona perusahaan, bukan zona server.
export function today(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: env.appTimezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(dateString, days) {
  const date = fromDateString(dateString);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateString(date);
}

export const daysBetween = (from, to) => Math.round((fromDateString(to) - fromDateString(from)) / 86400000);

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
// "2026-11-09" menjadi "9 November 2026", untuk judul berkas unduhan.
export function formatDateLong(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  return `${d} ${MONTHS_ID[m - 1]} ${y}`;
}
