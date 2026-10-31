import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import * as audit from '../audit/audit.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as settings from '../references/settings.service.js';
import * as users from '../users/users.repository.js';
import * as repository from './auth.repository.js';

// Permintaan refresh yang datang bersamaan (dua tab) memakai token lama yang baru saja dirotasi.
// Dalam jendela ini token lama ditolak biasa; di luar jendela dianggap dicuri dan semua sesi pengguna dicabut.
const ROTATION_GRACE_MS = 30 * 1000;

const invalidLogin = () => new AppError('Email atau kata sandi salah.', 401, 'INVALID_CREDENTIALS');
const sessionExpired = () => new AppError('Sesi Anda sudah berakhir. Silakan masuk kembali.', 401, 'UNAUTHORIZED');

// Hash pengganti saat email tidak terdaftar, agar waktu respons tidak membocorkan email mana yang ada.
const dummyHash = argon2.hash('pengganti-untuk-email-tidak-terdaftar');

export const hashPassword = (password) => argon2.hash(password);

const issueAccessToken = (user) => jwt.sign({ sub: String(user.id), role: user.role }, env.jwtSecret, {
  algorithm: 'HS256',
  expiresIn: env.accessTokenTtl,
});

async function issueSession(user, meta, db) {
  const refreshToken = generateToken();
  await repository.createRefreshToken({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.refreshTokenDays * 24 * 60 * 60 * 1000),
    userAgent: meta.userAgent?.slice(0, 255) ?? null,
    ip: meta.ip ?? null,
  }, db);
  const profile = await users.findProfileById(user.id, db);
  return { accessToken: issueAccessToken(user), refreshToken, user: users.toProfile(profile) };
}

export async function login(email, password, meta) {
  const user = await users.findByEmail(email);
  const valid = await argon2.verify(user?.passwordHash ?? await dummyHash, password);
  if (!user || !valid || !user.isActive) throw invalidLogin();
  if (user.role === 'sekolah' && !user.emailVerifiedAt) {
    throw new AppError('Email akun belum diverifikasi. Buka tautan verifikasi yang kami kirim ke email Anda.', 403, 'EMAIL_NOT_VERIFIED');
  }
  return prisma.$transaction(async (tx) => {
    await users.updateLastLogin(user.id, tx);
    return issueSession(user, meta, tx);
  });
}

export async function refresh(rawToken, meta) {
  if (!rawToken) throw sessionExpired();
  const outcome = await prisma.$transaction(async (tx) => {
    const stored = await repository.findRefreshToken(hashToken(rawToken), tx);
    if (!stored) return { error: true };
    if (stored.revokedAt) {
      if (Date.now() - stored.revokedAt.getTime() > ROTATION_GRACE_MS) await repository.revokeAllRefreshTokens(stored.userId, tx);
      return { error: true };
    }
    if (stored.expiresAt <= new Date() || !stored.user.isActive) return { error: true };
    const { count } = await repository.revokeRefreshTokenIfActive(stored.id, tx);
    if (count === 0) return { error: true };
    return issueSession(stored.user, meta, tx);
  });
  // Pencabutan sesi di atas harus tetap tersimpan, jadi error dilempar setelah transaksi selesai.
  if (outcome.error) throw sessionExpired();
  return outcome;
}

export async function logout(rawToken) {
  if (!rawToken) return;
  const stored = await repository.findRefreshToken(hashToken(rawToken));
  if (stored && !stored.revokedAt) await repository.revokeRefreshToken(stored.id);
}

export async function me(userId) {
  const profile = await users.findProfileById(userId);
  if (!profile) throw sessionExpired();
  return users.toProfile(profile);
}

// Dipakai untuk lupa kata sandi dan untuk akun baru yang dibuat admin. Tautan lama yang belum dipakai dibatalkan.
export async function sendPasswordLink(tx, user, { template, ttlMinutes, createdBy = null }) {
  const token = generateToken();
  await repository.expireUnusedSecureTokens('user', user.id, 'reset_password', tx);
  await repository.createSecureToken({
    tokenHash: hashToken(token),
    purpose: 'reset_password',
    subjectType: 'user',
    subjectId: user.id,
    expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
  }, tx);
  await notifications.enqueue(tx, {
    recipient: user.email,
    template,
    data: { name: user.name, resetUrl: `${env.appBaseUrl}/atur-ulang-kata-sandi?token=${token}`, ttlMinutes, ttlHours: Math.round(ttlMinutes / 60) },
    relatedType: 'user',
    relatedId: user.id,
    createdBy,
    sensitive: true,
  });
}

export async function forgotPassword(email) {
  const user = await users.findByEmail(email);
  if (!user || !user.isActive) return;
  const ttlMinutes = await settings.get('reset_password_ttl_minutes');
  await prisma.$transaction((tx) => sendPasswordLink(tx, user, { template: 'atur-ulang-kata-sandi', ttlMinutes }));
}

export async function resetPassword(rawToken, password) {
  const stored = await repository.findSecureToken(hashToken(rawToken), 'reset_password');
  if (!stored || stored.usedAt || stored.expiresAt <= new Date()) {
    throw new AppError('Tautan atur ulang kata sandi sudah tidak berlaku. Minta tautan baru dari halaman masuk.', 400, 'TOKEN_INVALID');
  }
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    await repository.markSecureTokenUsed(stored.id, tx);
    // Tautan dikirim ke email akun, jadi berhasil memakainya membuktikan email itu milik pengguna.
    await users.updatePassword(stored.subjectId, passwordHash, tx);
    await users.markEmailVerified(stored.subjectId, tx);
    await repository.revokeAllRefreshTokens(stored.subjectId, tx);
    await audit.log(tx, { entity: 'users', entityId: stored.subjectId, action: 'reset_password', userId: stored.subjectId });
  });
}
