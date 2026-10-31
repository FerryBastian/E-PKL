import { env } from './env.js';

const levels = { debug: 10, info: 20, warn: 30, error: 40 };
const minLevel = levels[process.env.LOG_LEVEL] ?? (env.nodeEnv === 'test' ? levels.warn : levels.info);

// Produksi menulis satu baris JSON per kejadian agar mudah dibaca agregator log.
function write(level, message, fields = {}) {
  if (levels[level] < minLevel) return;
  const out = level === 'error' || level === 'warn' ? process.stderr : process.stdout;
  if (env.nodeEnv === 'production') {
    out.write(`${JSON.stringify({ time: new Date().toISOString(), level, message, ...fields })}\n`);
    return;
  }
  const extra = Object.keys(fields).length ? ` ${JSON.stringify(fields)}` : '';
  out.write(`[${level}] ${message}${extra}\n`);
}

export const logger = {
  debug: (message, fields) => write('debug', message, fields),
  info: (message, fields) => write('info', message, fields),
  warn: (message, fields) => write('warn', message, fields),
  error: (message, fields) => write('error', message, fields),
};
