import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const limited = (message) => (req, res) => res.status(429).json({
  success: false,
  message,
  error: { code: 'TOO_MANY_REQUESTS', requestId: req.id },
});

const build = (windowMinutes, limit, message, options = {}) => rateLimit({
  windowMs: windowMinutes * 60 * 1000,
  limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  handler: limited(message),
  ...options,
});

// Hanya percobaan masuk yang gagal yang dihitung: penebakan kata sandi tetap dibatasi, tetapi pengguna yang berhasil
// masuk (atau beberapa akun instansi di balik satu IP sekolah) tidak saling menghabiskan jatah.
export const loginLimiter = build(15, 10, 'Terlalu banyak percobaan masuk. Tunggu 15 menit lalu coba lagi.', { skipSuccessfulRequests: true });
// Masuk dengan Google punya jatah sendiri (satu kali masuk memakai dua permintaan: mulai dan callback). Keduanya dibuka
// lewat navigasi browser, jadi saat jatah habis pengguna dikembalikan ke halaman Masuk dengan pesan, bukan JSON.
export const googleLimiter = build(15, 30, '', {
  handler: (req, res) => res.redirect(`${env.appBaseUrl}/masuk?alasan=google-terlalu-sering`),
});
export const passwordResetLimiter = build(15, 5, 'Terlalu banyak permintaan. Tunggu 15 menit lalu coba lagi.');
export const publicLimiter = build(1, 60, 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.');
export const applyLimiter = build(15, 10, 'Terlalu banyak pengajuan dari perangkat ini. Tunggu 15 menit lalu coba lagi.');
