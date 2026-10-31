import { logger } from '../config/logger.js';

// Hanya metode, path, status, dan durasi. Body dan query tidak dicatat karena bisa berisi data pribadi.
export const requestLog = (req, res, next) => {
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    logger.info('request', { requestId: req.id, method: req.method, path: req.originalUrl.split('?')[0], status: res.statusCode, ms: Math.round(ms) });
  });
  next();
};
