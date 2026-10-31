import { logger } from '../config/logger.js';

// Segmen path sepanjang token tautan (status pengajuan, form data diri) disamarkan karena token itu kredensial.
export const redactPath = (url) => url.split('?')[0].replace(/\/[A-Za-z0-9_-]{32,}(?=\/|$)/g, '/[token]');

// Hanya metode, path, status, dan durasi. Body dan query tidak dicatat karena bisa berisi data pribadi.
export const requestLog = (req, res, next) => {
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    logger.info('request', { requestId: req.id, method: req.method, path: redactPath(req.originalUrl), status: res.statusCode, ms: Math.round(ms) });
  });
  next();
};
