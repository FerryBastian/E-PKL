import nodemailer from 'nodemailer';
import { env } from './env.js';

// Tanpa SMTP_HOST (hanya di luar produksi) email tidak keluar ke mana pun; isinya dicatat di log oleh worker.
export const mailTransport = env.smtp.host
  ? nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  })
  : nodemailer.createTransport({ jsonTransport: true });

export const mailFrom = env.smtp.from;
export const mailIsLogOnly = !env.smtp.host;
