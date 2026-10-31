import { env } from '../../config/env.js';

// Kontrak yang dipakai modul lain (instruksi bagian 8). Modul bisnis tidak memanggil DBIS langsung.
// createOrUpdateAccount → { status: 'aktif' | 'menunggu_manual' }, sendNotification → void, getAccountStatus → 'aktif' | 'belum' | null.
const mock = {
  supportsNotifications: true,
  async createOrUpdateAccount() { return { status: 'aktif' }; },
  async sendNotification() {},
  async getAccountStatus() { return 'aktif'; },
};

// Mode manual: akun didaftarkan HRD di DBIS dari file ekspor CSV, lalu status aktivasi diimpor kembali.
const manual = {
  supportsNotifications: false,
  async createOrUpdateAccount() { return { status: 'menunggu_manual' }; },
  async sendNotification() { throw new Error('DBIS mode manual tidak mengirim notifikasi otomatis.'); },
  async getAccountStatus() { return null; },
};

// Diaktifkan setelah dokumentasi API DBIS tersedia (A2).
const unavailable = () => { throw new Error('Integrasi API DBIS belum tersedia. Gunakan DBIS_MODE mock atau manual.'); };
const api = {
  supportsNotifications: true,
  createOrUpdateAccount: unavailable,
  sendNotification: unavailable,
  getAccountStatus: unavailable,
};

const adapters = { mock, manual, api };
export const dbisAdapter = () => adapters[env.dbis.mode];
export const dbisMode = () => env.dbis.mode;
