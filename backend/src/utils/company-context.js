import { AsyncLocalStorage } from 'node:async_hooks';

// Perusahaan aktif per request (docs/multi-perusahaan.md). Diisi middleware setelah login: perusahaan akun untuk HRD dan
// Divisi, pilihan superadmin (header X-Company) untuk admin. Akun instansi, halaman publik, dan job harian berjalan tanpa
// perusahaan aktif; bagian yang membuat data milik perusahaan menjalankannya di dalam runWithCompany.
const storage = new AsyncLocalStorage();

export const currentCompanyId = () => storage.getStore()?.companyId ?? null;
// Superadmin juga melihat catatan tanpa perusahaan (email akun, audit identitas instansi) di Pesan keluar dan Audit log.
export const includesShared = () => Boolean(storage.getStore()?.includeShared);
export const runWithCompany = (companyId, fn) => storage.run({ companyId }, fn);
// Untuk middleware Express: konteks berlaku sampai akhir request.
export const enterCompany = (companyId, { includeShared = false } = {}) => storage.enterWith({ companyId, includeShared });
