import { env } from '../../config/env.js';
import { fetchActivity } from './dbis.client.js';
import { mockActivity } from './dbis.mock-activity.js';
import { mockEmployees } from './dbis.mock-employees.js';

// Kontrak yang dipakai modul lain (instruksi bagian 8). Modul bisnis tidak memanggil DBIS langsung.
// createOrUpdateAccount → { status: 'aktif' | 'menunggu_manual' }, sendNotification → void, getAccountStatus → 'aktif' | 'belum' | null.
// getActivity(participant, { from, to, today }) → { attendance: [{ tanggal, status, jamMasuk, jamPulang, worktimeMenit, lostTimeMenit, lokasi }],
//   `lokasi` (sejak 2026-11-20, opsional): tempat absen hari itu, { id, nama } area atau workshop dari DBIS, null bila tidak
//   tercatat. Dipakai deteksi peserta yang absen di lokasi lain dari penempatannya (rolling yang belum dicatat).
//   leaves: [{ id, jenis, mulai, selesai, alasan, status }], scores: { evaluations: [{ periode, tanggal, aspek: [{ nama, nilai }] }] } }.
//   Status absensi mengikuti workflow bagian 10: hadir, terlambat, pulang_awal, sakit, izin, kegiatan_sekolah, alfa.
//   Dibaca langsung saat instansi membuka monitoring dan tidak disimpan di E-PKL. `supportsActivity` false berarti belum tersambung.
// verifyEmployee(username, password) → karyawan atau null bila username atau kata sandi salah (login karyawan, 2026-11-13):
//   { dbisId, username, nama, email, jabatan, perusahaan (kode perusahaan di E-PKL), divisi: { id, nama }, workshop: { id, nama } | null }.
//   [ASUMSI] bentuk data ini menunggu dokumentasi API DBIS; `supportsLogin` false berarti login karyawan tidak ditampilkan.
const mock = {
  supportsNotifications: true,
  supportsActivity: true,
  // Hanya di luar production dan bila kata sandi contoh diisi (env.dbis.mockPassword).
  get supportsLogin() { return Boolean(env.dbis.mockPassword); },
  async verifyEmployee(username, password) {
    if (!env.dbis.mockPassword || password !== env.dbis.mockPassword) return null;
    return mockEmployees.find((e) => e.username === username.toLowerCase()) ?? null;
  },
  async createOrUpdateAccount() { return { status: 'aktif' }; },
  async sendNotification() {},
  async getAccountStatus() { return 'aktif'; },
  async getActivity(participant, range) { return mockActivity(participant, range); },
};

// Mode manual: akun didaftarkan HRD di DBIS dari file ekspor CSV, lalu status aktivasi diimpor kembali.
const manual = {
  supportsNotifications: false,
  supportsActivity: false,
  supportsLogin: false,
  async verifyEmployee() { return null; },
  async createOrUpdateAccount() { return { status: 'menunggu_manual' }; },
  async sendNotification() { throw new Error('DBIS mode manual tidak mengirim notifikasi otomatis.'); },
  async getAccountStatus() { return null; },
  async getActivity() { throw new Error('DBIS mode manual tidak menyediakan data absensi.'); },
};

// Baru absensi (getActivity) yang tersambung ke API DBIS lewat dbis.client.js; metode lain menunggu API DBIS (A2).
const unavailable = () => { throw new Error('Integrasi API DBIS belum tersedia. Gunakan DBIS_MODE mock atau manual.'); };
const api = {
  supportsNotifications: true,
  supportsActivity: true,
  // Dinyalakan bersama verifyEmployee setelah API login DBIS tersedia.
  supportsLogin: false,
  verifyEmployee: unavailable,
  createOrUpdateAccount: unavailable,
  sendNotification: unavailable,
  getAccountStatus: unavailable,
  getActivity: fetchActivity,
};

const adapters = { mock, manual, api };
export const dbisAdapter = () => adapters[env.dbis.mode];
export const dbisMode = () => env.dbis.mode;
