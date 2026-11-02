import { env } from '../../config/env.js';
import { noContent, success } from '../../utils/api-response.js';
import * as service from './auth.service.js';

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

export const login = async (req, res) => sendSession(res, await service.login(req.body.email, req.body.password, meta(req)), 'Berhasil masuk.');
export const refresh = async (req, res) => sendSession(res, await service.refresh(req.cookies?.[REFRESH_COOKIE], meta(req)));

export const logout = async (req, res) => {
  await service.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  noContent(res);
};

export const me = async (req, res) => success(res, await service.me(req.user.id, req.actor));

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

export const registerSchool = async (req, res) => {
  await service.registerSchool(req.body);
  success(res, null, 'Pendaftaran akun diterima. Buka tautan verifikasi yang kami kirim ke email Anda.', 201);
};

export const verifyEmail = async (req, res) => {
  await service.verifyEmail(req.body.token);
  success(res, null, 'Email terverifikasi. Akun Anda menunggu persetujuan HRD; kami mengirim email setelah disetujui.');
};
