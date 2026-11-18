import 'dotenv/config';
import path from 'node:path';

// Setting TZ before anything else runs makes Date read form values in the company's time zone.
const appTimezone = process.env.APP_TIMEZONE || 'Asia/Jakarta';
process.env.TZ = appTimezone;

const nodeEnv = process.env.NODE_ENV || 'development';
const required = ['DATABASE_URL', 'FRONTEND_ORIGIN', 'JWT_SECRET', 'APP_BASE_URL', 'DATA_ENCRYPTION_KEY'];
// Without SMTP, non-production environments fall back to a transport that only logs the message.
if (nodeEnv === 'production') required.push('SMTP_HOST', 'SMTP_FROM', 'DBIS_MODE');
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}
if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters long');
if (process.env.DATA_ENCRYPTION_KEY.length < 32) throw new Error('DATA_ENCRYPTION_KEY must be at least 32 characters long');
const dbisMode = process.env.DBIS_MODE || 'mock';
if (!['mock', 'manual', 'api'].includes(dbisMode)) throw new Error('DBIS_MODE must be one of mock, manual, api');
if (dbisMode === 'api') {
  for (const key of ['DBIS_BASE_URL', 'DBIS_API_KEY']) {
    if (!process.env[key]) throw new Error(`Missing required environment variable for DBIS_MODE=api: ${key}`);
  }
}
// The demo superadmin can act as other accounts without their password, so it must never run in production.
const roleSwitchEnabled = process.env.ROLE_SWITCH_ENABLED === 'true';
if (roleSwitchEnabled && nodeEnv === 'production') throw new Error('ROLE_SWITCH_ENABLED must not be true in production');

export const env = {
  nodeEnv,
  appTimezone,
  port: Number(process.env.PORT || 3010),
  frontendOrigin: process.env.FRONTEND_ORIGIN,
  trustProxy: process.env.TRUST_PROXY || 'loopback',
  appBaseUrl: process.env.APP_BASE_URL.replace(/\/+$/, ''),
  jwtSecret: process.env.JWT_SECRET,
  dataEncryptionKey: process.env.DATA_ENCRYPTION_KEY,
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS || 7),
  storagePath: path.resolve(process.env.STORAGE_PATH || 'storage'),
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || 'DIIP <no-reply@localhost>',
  },
  jobsEnabled: process.env.JOBS_ENABLED !== 'false',
  // Saklar sementara (permintaan pengguna 2026-11-18): selama `true`, email dan WhatsApp tidak dikirim. Pesannya tetap
  // tercatat di Pesan keluar berstatus Ditahan dan tidak terkirim otomatis setelah saklar dimatikan.
  messagingPaused: process.env.MESSAGING_PAUSED === 'true',
  // Pengiriman WhatsApp lewat layanan GOWA. Selama GOWA_BASE_URL kosong, tidak ada pesan WhatsApp yang diantrekan.
  whatsapp: {
    baseUrl: (process.env.GOWA_BASE_URL || '').replace(/\/+$/, ''),
    username: (process.env.GOWA_BASIC_AUTH || '').split(':')[0],
    password: (process.env.GOWA_BASIC_AUTH || '').split(':').slice(1).join(':'),
    deviceId: process.env.GOWA_DEVICE_ID || '',
    // Jeda antarpesan, ditambah acak sampai dua kali lipat: pengiriman beruntun berisiko membuat nomor diblokir WhatsApp.
    delayMs: Number(process.env.GOWA_SEND_DELAY_MS ?? 3000),
  },
  roleSwitchEnabled,
  // Sumber data sekolah dan kampus untuk form identitas instansi. Tanpa key API Indonesia, sekolah dicari di API
  // komunitas gratis (bisa dimatikan dengan INSTITUTION_FREE_LOOKUP=false) dan kampus diisi manual.
  institutionLookup: {
    apiIndonesiaKey: process.env.APIINDONESIA_API_KEY || '',
    freeSchoolLookup: process.env.INSTITUTION_FREE_LOOKUP !== 'false',
  },
  // Kosong berarti tombol Masuk dengan Google tidak ditampilkan.
  google: { clientId: process.env.GOOGLE_CLIENT_ID || '', clientSecret: process.env.GOOGLE_CLIENT_SECRET || '' },
  // `mockPassword`: kata sandi karyawan contoh untuk login DBIS mode mock (di luar production saja); bawaannya SEED_DEV_PASSWORD.
  dbis: {
    mode: dbisMode, baseUrl: process.env.DBIS_BASE_URL, apiKey: process.env.DBIS_API_KEY,
    mockPassword: nodeEnv === 'production' ? '' : (process.env.DBIS_MOCK_PASSWORD || process.env.SEED_DEV_PASSWORD || ''),
  },
};
