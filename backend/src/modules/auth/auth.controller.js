import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { noContent, success } from '../../utils/api-response.js';
import { generateToken } from '../../utils/tokens.js';
import { dbisAdapter } from '../dbis/dbis.adapter.js';
import * as employees from '../employees/employees.service.js';
import * as service from './auth.service.js';
import * as google from './google.js';

export const REFRESH_COOKIE = 'epkl_refresh';
const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: env.nodeEnv === 'production',
  path: '/api/v1/auth',
};

const meta = (req) => ({ userAgent: req.get('user-agent'), ip: req.ip });

function sendSession(res, { accessToken, refreshToken, user }, message) {
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: env.refreshTokenDays * 24 * 60 * 60 * 1000 });
  success(res, { accessToken, user }, message);
}

// Isian tanpa "@" adalah username karyawan DBIS (2026-11-13); email tetap masuk dengan akun E-PKL.
export const login = async (req, res) => {
  const { email: identifier, password } = req.body;
  const session = identifier.includes('@')
    ? await service.login(identifier, password, meta(req))
    : await employees.loginWithDbis(identifier, password, meta(req));
  sendSession(res, session, 'Berhasil masuk.');
};
// Tanpa cookie sama sekali berarti pengunjung belum pernah masuk: jawaban 204 (tidak ada sesi), bukan 401, supaya halaman
// publik tidak mencatat error di konsol browser setiap dibuka (audit 2026-11-19). Cookie yang tidak sah tetap 401.
export const refresh = async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE];
  if (!rawToken) return res.status(204).send();
  return sendSession(res, await service.refresh(rawToken, meta(req)));
};

export const logout = async (req, res) => {
  await service.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  noContent(res);
};

export const me = async (req, res) => success(res, await service.me(req.user.id, req.actor, req.company));

// Superadmin demo memakai id aslinya walau sedang memegang sesi akun lain.
export const switchTargets = async (req, res) => success(res, await service.switchTargets(req.actor?.id ?? req.user.id));
export const switchAccount = async (req, res) => sendSession(
  res,
  await service.switchAccount(req.actor?.id ?? req.user.id, req.body.userId, req.cookies?.[REFRESH_COOKIE], meta(req)),
  'Akun berhasil dialihkan.',
);

export const forgotPassword = async (req, res) => {
  await service.forgotPassword(req.body.email);
  success(res, null, 'Jika email terdaftar, tautan atur ulang kata sandi sudah dikirim ke email tersebut.');
};

export const resetPassword = async (req, res) => {
  const session = await service.resetPassword(req.body.token, req.body.password, meta(req));
  if (session) sendSession(res, session, 'Kata sandi tersimpan. Anda sudah masuk.');
  else success(res, null, 'Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru.');
};

export const options = async (req, res) => success(res, { google: google.googleEnabled(), dbis: dbisAdapter().supportsLogin });

// State dan nonce disimpan di cookie singkat. SameSite lax karena Google mengembalikan pengguna lewat navigasi
// lintas situs; cookie strict tidak akan ikut terkirim ke callback.
const GOOGLE_COOKIE = 'epkl_google';
const googleCookie = { httpOnly: true, sameSite: 'lax', secure: env.nodeEnv === 'production', path: '/api/v1/auth/google' };
const toLogin = (alasan) => `${env.appBaseUrl}/masuk?alasan=${alasan}`;
// Hanya path internal aplikasi, supaya parameter redirect tidak bisa mengarah ke situs lain.
const safePath = (value) => (typeof value === 'string' && /^\/(?!\/)/.test(value) && !value.startsWith('/api/') ? value : null);

export const googleStart = async (req, res) => {
  if (!google.googleEnabled()) return res.redirect(toLogin('google-belum-aktif'));
  const state = generateToken();
  const nonce = generateToken();
  res.cookie(GOOGLE_COOKIE, JSON.stringify({ state, nonce, redirect: safePath(req.query.redirect) }), { ...googleCookie, maxAge: 10 * 60 * 1000 });
  return res.redirect(google.authorizationUrl(state, nonce));
};

const googleReasons = { GOOGLE_NOT_ALLOWED: 'google-staf', ACCOUNT_INACTIVE: 'google-nonaktif' };

export const googleCallback = async (req, res) => {
  let saved = null;
  try {
    saved = JSON.parse(req.cookies?.[GOOGLE_COOKIE] ?? 'null');
  } catch {
    saved = null;
  }
  res.clearCookie(GOOGLE_COOKIE, googleCookie);
  if (req.query.error) return res.redirect(toLogin('google-batal'));
  if (!saved?.state || req.query.state !== saved.state || typeof req.query.code !== 'string') return res.redirect(toLogin('google-gagal'));
  try {
    const identity = await google.fetchIdentity(req.query.code, saved.nonce);
    const session = await service.loginWithGoogle(identity, meta(req));
    if (!session) return res.redirect(toLogin('google-menunggu'));
    res.cookie(REFRESH_COOKIE, session.refreshToken, { ...cookieOptions, maxAge: env.refreshTokenDays * 24 * 60 * 60 * 1000 });
    // Aplikasi memulihkan sesi dari cookie refresh saat dimuat, jadi cukup diarahkan ke halamannya.
    return res.redirect(`${env.appBaseUrl}${safePath(saved.redirect) ?? '/beranda'}`);
  } catch (error) {
    if (!error.code) logger.error('masuk dengan Google gagal', { error: error.message });
    return res.redirect(toLogin(googleReasons[error.code] ?? 'google-gagal'));
  }
};
