import { env } from '../../config/env.js';
import { scheduleOf } from '../../utils/worktime.js';

// Klien API DBIS untuk membaca absensi peserta (hanya baca). Bentuk permintaan dan jawaban di bawah ini usulan E-PKL
// untuk developer DBIS ([ASUMSI] sampai DBIS menyelesaikan endpoint-nya); dokumennya di docs/api.md bagian DBIS.
//
//   GET {DBIS_BASE_URL}/pkl/attendance?kodePeserta=&from=YYYY-MM-DD&to=YYYY-MM-DD   (header X-API-Key)
//   200 { data: { attendance: [...], leaves?: [...], scores?: { evaluations: [...] } } }
//
// Kegagalan dilempar sebagai Error berisi alasannya supaya tercatat di dbis_sync_logs.
const TIMEOUT_MS = 15_000;
const MAX_IN_FLIGHT = 5;
const STATUSES = ['hadir', 'terlambat', 'pulang_awal', 'sakit', 'izin', 'kegiatan_sekolah', 'alfa'];
const LEAVE_TYPES = ['izin', 'sakit', 'kegiatan_sekolah', 'cuti'];
const LEAVE_STATUSES = ['diajukan', 'disetujui', 'ditolak'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const bad = (message) => new Error(`Jawaban DBIS tidak sesuai kontrak: ${message}`);

// Rekap memanggil satu peserta per baris secara bersamaan; antrean ini menjaga DBIS tidak kebanjiran permintaan.
let inFlight = 0;
const waiting = [];
async function limited(task) {
  if (inFlight >= MAX_IN_FLIGHT) await new Promise((resolve) => waiting.push(resolve));
  inFlight += 1;
  try {
    return await task();
  } finally {
    inFlight -= 1;
    waiting.shift()?.();
  }
}

async function get(path, params) {
  const { baseUrl, apiKey } = env.dbis;
  if (!baseUrl || !apiKey) throw new Error('DBIS_BASE_URL dan DBIS_API_KEY harus diisi untuk DBIS_MODE=api.');
  const url = new URL(`${baseUrl.replace(/\/+$/, '')}${path}`);
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  const response = await fetch(url, { headers: { Accept: 'application/json', 'X-API-Key': apiKey }, signal: AbortSignal.timeout(TIMEOUT_MS) }).catch((error) => {
    throw new Error(`DBIS tidak bisa dihubungi (${error.cause?.code ?? error.message}).`);
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`DBIS ${response.status}: ${body?.message ?? 'jawaban tidak dikenal'}`);
  if (!body || typeof body.data !== 'object' || body.data === null) throw bad('isi "data" tidak ada.');
  return body.data;
}

function attendanceRow(row, index) {
  const at = `attendance[${index}]`;
  if (!DATE.test(row?.tanggal ?? '')) throw bad(`${at}.tanggal harus YYYY-MM-DD.`);
  if (!STATUSES.includes(row.status)) throw bad(`${at}.status "${row.status}" tidak dikenal.`);
  for (const key of ['jamMasuk', 'jamPulang']) {
    if (row[key] != null && !CLOCK.test(row[key])) throw bad(`${at}.${key} harus HH:MM.`);
  }
  for (const key of ['worktimeMenit', 'lostTimeMenit']) {
    if (row[key] != null && !(Number.isInteger(row[key]) && row[key] >= 0)) throw bad(`${at}.${key} harus bilangan bulat menit, 0 atau lebih.`);
  }
  // Lokasi absen opsional: { id?, nama }. [ASUMSI] bentuknya menunggu dokumentasi API DBIS.
  if (row.lokasi != null && (typeof row.lokasi !== 'object' || typeof row.lokasi.nama !== 'string' || !row.lokasi.nama.trim())) {
    throw bad(`${at}.lokasi harus { id, nama } atau null.`);
  }
  return {
    tanggal: row.tanggal,
    status: row.status,
    lokasi: row.lokasi ? { id: row.lokasi.id == null ? null : String(row.lokasi.id), nama: row.lokasi.nama.trim() } : null,
    jamMasuk: row.jamMasuk?.slice(0, 5) ?? null,
    jamPulang: row.jamPulang?.slice(0, 5) ?? null,
    worktimeMenit: row.worktimeMenit ?? scheduleOf(row.tanggal)?.worktimeMenit ?? 0,
    lostTimeMenit: row.lostTimeMenit ?? 0,
  };
}

function leaveRow(row, index) {
  const at = `leaves[${index}]`;
  if (!LEAVE_TYPES.includes(row?.jenis)) throw bad(`${at}.jenis "${row?.jenis}" tidak dikenal.`);
  if (!DATE.test(row.mulai ?? '') || !DATE.test(row.selesai ?? '')) throw bad(`${at}.mulai dan selesai harus YYYY-MM-DD.`);
  if (!LEAVE_STATUSES.includes(row.status)) throw bad(`${at}.status "${row.status}" tidak dikenal.`);
  return { id: String(row.id ?? `${row.jenis}-${row.mulai}`), jenis: row.jenis, mulai: row.mulai, selesai: row.selesai, alasan: row.alasan ?? '', status: row.status };
}

function evaluationRow(row, index) {
  if (!Array.isArray(row?.aspek)) throw bad(`scores.evaluations[${index}].aspek harus berupa daftar.`);
  return { periode: String(row.periode ?? ''), tanggal: row.tanggal ?? null, aspek: row.aspek.map((a) => ({ nama: String(a.nama), nilai: Number(a.nilai) })) };
}

const list = (value, name) => {
  if (value == null) return [];
  if (!Array.isArray(value)) throw bad(`${name} harus berupa daftar.`);
  return value;
};

// Jawaban DBIS dipetakan ke bentuk getActivity di dbis.adapter.js. Baris di luar rentang diabaikan; leaves dan scores
// boleh tidak ada (DBIS belum menyediakannya) dan menjadi kosong.
export function toActivity(data, { from, to }) {
  const attendance = list(data.attendance, 'attendance').map(attendanceRow)
    .filter((row) => row.tanggal >= from && row.tanggal <= to)
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  return {
    attendance,
    leaves: list(data.leaves, 'leaves').map(leaveRow),
    scores: { evaluations: list(data.scores?.evaluations, 'scores.evaluations').map(evaluationRow) },
  };
}

export const fetchActivity = (participant, range) => limited(async () => {
  const data = await get('/pkl/attendance', { kodePeserta: participant.kodePeserta, from: range.from, to: range.to });
  return toActivity(data, range);
});
