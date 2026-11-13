import { AppError } from './app-error.js';

// Akun instansi yang menunggu persetujuan bergabung (audit keamanan 2026-11-13) hanya bisa mengirim pengajuan dan melihat
// pengajuan kirimannya sendiri. Data bersama instansi (pengajuan akun lain, Monitoring siswa, MOU, chat HRD) baru terbuka
// setelah disetujui. `req.user.schoolId` hanya terisi untuk akun yang sudah disetujui; yang menunggu memakai `pendingSchoolId`.
export function requireInstitution(user) {
  if (user.schoolId) return user.schoolId;
  if (user.pendingSchoolId) {
    throw new AppError('Akun Anda masih menunggu persetujuan untuk bergabung dengan instansi ini.', 403, 'INSTITUTION_PENDING');
  }
  throw new AppError('Akun Anda belum terhubung ke instansi. Isi identitas instansi dulu.', 409, 'INVALID_STATE');
}

// Middleware untuk rute yang seluruhnya berisi data bersama instansi.
export const verifiedInstitution = (req, res, next) => {
  requireInstitution(req.user);
  next();
};
