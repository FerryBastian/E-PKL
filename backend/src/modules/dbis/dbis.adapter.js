import { env } from '../../config/env.js';
import { mockActivity } from './dbis.mock-activity.js';

// Kontrak yang dipakai modul lain (instruksi bagian 8). Modul bisnis tidak memanggil DBIS langsung.
// createOrUpdateAccount → { status: 'aktif' | 'menunggu_manual' }, sendNotification → void, getAccountStatus → 'aktif' | 'belum' | null.
// getActivity(participant, { from, to, today }) → { attendance: [{ tanggal, status, jamMasuk, jamPulang, worktimeMenit, lostTimeMenit }],
//   leaves: [{ id, jenis, mulai, selesai, alasan, status }], scores: { evaluations: [{ periode, tanggal, aspek: [{ nama, nilai }] }] } }.
//   Status absensi mengikuti workflow bagian 10: hadir, terlambat, pulang_awal, sakit, izin, kegiatan_sekolah, alfa.
//   Dibaca langsung saat instansi membuka monitoring dan tidak disimpan di E-PKL. `supportsActivity` false berarti belum tersambung.
const mock = {
  supportsNotifications: true,
  supportsActivity: true,
  async createOrUpdateAccount() { return { status: 'aktif' }; },
  async sendNotification() {},
  async getAccountStatus() { return 'aktif'; },
  async getActivity(participant, range) { return mockActivity(participant, range); },
};

// Mode manual: akun didaftarkan HRD di DBIS dari file ekspor CSV, lalu status aktivasi diimpor kembali.
const manual = {
  supportsNotifications: false,
  supportsActivity: false,
  async createOrUpdateAccount() { return { status: 'menunggu_manual' }; },
  async sendNotification() { throw new Error('DBIS mode manual tidak mengirim notifikasi otomatis.'); },
  async getAccountStatus() { return null; },
  async getActivity() { throw new Error('DBIS mode manual tidak menyediakan data absensi.'); },
};

// Diaktifkan setelah dokumentasi API DBIS tersedia (A2).
const unavailable = () => { throw new Error('Integrasi API DBIS belum tersedia. Gunakan DBIS_MODE mock atau manual.'); };
const api = {
  supportsNotifications: true,
  supportsActivity: true,
  createOrUpdateAccount: unavailable,
  sendNotification: unavailable,
  getAccountStatus: unavailable,
  getActivity: unavailable,
};

const adapters = { mock, manual, api };
export const dbisAdapter = () => adapters[env.dbis.mode];
export const dbisMode = () => env.dbis.mode;
