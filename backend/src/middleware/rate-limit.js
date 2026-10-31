import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const limited = (message) => (req, res) => res.status(429).json({
  success: false,
  message,
  error: { code: 'TOO_MANY_REQUESTS', requestId: req.id },
});

const build = (windowMinutes, limit, message) => rateLimit({
  windowMs: windowMinutes * 60 * 1000,
  limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  handler: limited(message),
});

export const loginLimiter = build(15, 10, 'Terlalu banyak percobaan masuk. Tunggu 15 menit lalu coba lagi.');
export const passwordResetLimiter = build(15, 5, 'Terlalu banyak permintaan. Tunggu 15 menit lalu coba lagi.');
export const publicLimiter = build(1, 60, 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.');
export const applyLimiter = build(15, 10, 'Terlalu banyak pengajuan dari perangkat ini. Tunggu 15 menit lalu coba lagi.');
