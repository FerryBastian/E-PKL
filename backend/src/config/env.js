import 'dotenv/config';

// Setting TZ before anything else runs makes Date read form values in the company's time zone.
const appTimezone = process.env.APP_TIMEZONE || 'Asia/Jakarta';
process.env.TZ = appTimezone;

const required = ['DATABASE_URL', 'FRONTEND_ORIGIN'];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  appTimezone,
  port: Number(process.env.PORT || 3010),
  frontendOrigin: process.env.FRONTEND_ORIGIN,
  trustProxy: process.env.TRUST_PROXY || 'loopback',
};
