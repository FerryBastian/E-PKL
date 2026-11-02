import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { canSwitchAccounts } from '../../middleware/auth.js';
import { AppError } from '../../utils/app-error.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import * as audit from '../audit/audit.service.js';
import * as notifications from '../notifications/notifications.service.js';
import { hasActiveMou } from '../schools/mou.service.js';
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

// `act` diisi saat superadmin demo sedang memakai akun lain (lihat switchAccount).
const issueAccessToken = (user, actor) => jwt.sign({ sub: String(user.id), role: user.role, ...(actor ? { act: String(actor.id) } : {}) }, env.jwtSecret, {
  algorithm: 'HS256',
  expiresIn: env.accessTokenTtl,
});

// Profil ditambah info peralihan akun bila superadmin demo yang memegang sesi ini.
async function profileFor(userId, actor, db) {
  const profile = await users.findProfileById(userId, db);
  if (!profile) return null;
  const owner = actor ?? profile;
  const roleSwitch = canSwitchAccounts(owner) ? { actor: { id: owner.id, name: owner.name }, active: Boolean(actor) } : null;
  return { ...users.toProfile(profile), roleSwitch };
}

async function issueSession(user, meta, db, actor = null) {
  const refreshToken = generateToken();
  await repository.createRefreshToken({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.refreshTokenDays * 24 * 60 * 60 * 1000),
    userAgent: meta.userAgent?.slice(0, 255) ?? null,
    ip: meta.ip ?? null,
    actorId: actor?.id ?? null,
  }, db);
  return { accessToken: issueAccessToken(user, actor), refreshToken, user: await profileFor(user.id, actor, db) };
}

export async function login(email, password, meta) {
  const user = await users.findByEmail(email);
  const valid = await argon2.verify(user?.passwordHash ?? await dummyHash, password);
  if (!user || !valid || !user.isActive) throw invalidLogin();
  if (user.role === 'sekolah' && !user.emailVerifiedAt) {
    throw new AppError('Email akun belum diverifikasi. Buka tautan verifikasi yang kami kirim ke email Anda.', 403, 'EMAIL_NOT_VERIFIED');
  }
  if (!user.approvedAt) {
    throw new AppError('Akun Anda menunggu persetujuan HRD. Kami mengirim email setelah akun disetujui.', 403, 'ACCOUNT_PENDING');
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
    const actor = stored.actorId ? await users.findById(stored.actorId, tx) : null;
    if (stored.actorId && !canSwitchAccounts(actor)) return { error: true };
    const { count } = await repository.revokeRefreshTokenIfActive(stored.id, tx);
    if (count === 0) return { error: true };
    return issueSession(stored.user, meta, tx, actor);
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

export async function me(userId, actor = null) {
  const profile = await profileFor(userId, actor ? await users.findById(actor.id) : null);
  if (!profile) throw sessionExpired();
  return profile;
}

// Akun demo: daftar akun yang bisa dipakai superadmin, dikelompokkan per peran. Akun siswa baru masuk daftar setelah
// kata sandinya dibuat (email terverifikasi), supaya pendaftar yang belum aktif tidak memenuhi daftar.
const needsVerifiedEmail = ['sekolah', 'siswa'];
const canBeUsed = (user) => user.isActive && user.approvedAt && (!needsVerifiedEmail.includes(user.role) || user.emailVerifiedAt);
const forbiddenSwitch = () => new AppError('Peralihan akun hanya untuk akun superadmin demo.', 403, 'FORBIDDEN');

export async function switchTargets(actorId) {
  const actor = await users.findById(actorId);
  if (!canSwitchAccounts(actor)) throw forbiddenSwitch();
  const rows = await users.findSwitchTargets(actorId);
  return rows.filter(canBeUsed).map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, division: u.division, school: u.school }));
}

// Mengganti sesi menjadi milik akun tujuan tanpa kata sandinya. `targetUserId` = superadmin sendiri berarti kembali.
export async function switchAccount(actorId, targetUserId, currentRefresh, meta) {
  const actor = await users.findById(actorId);
  if (!canSwitchAccounts(actor)) throw forbiddenSwitch();
  const back = targetUserId === actor.id;
  const target = back ? actor : await users.findById(targetUserId);
  if (!target || !canBeUsed(target) || (!back && target.canSwitchRole)) throw new AppError('Akun tujuan tidak ditemukan atau tidak aktif.', 404, 'NOT_FOUND');
  return prisma.$transaction(async (tx) => {
    if (currentRefresh) {
      const stored = await repository.findRefreshToken(hashToken(currentRefresh), tx);
      if (stored && !stored.revokedAt) await repository.revokeRefreshToken(stored.id, tx);
    }
    await audit.log(tx, {
      entity: 'users', entityId: target.id, action: back ? 'switch_back' : 'switch_account',
      newValue: { role: target.role, email: target.email }, userId: actor.id,
    });
    return issueSession(target, meta, tx, back ? null : actor);
  });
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

// Registrasi akun sekolah: email diverifikasi lewat tautan, lalu akun menunggu persetujuan HRD sebelum bisa masuk.
export async function registerSchool({ schoolId, name, email, phone, password }) {
  if (!await hasActiveMou(schoolId)) {
    throw new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', [{ field: 'schoolId', message: 'Pilih sekolah yang memiliki MOU aktif.' }]);
  }
  if (await users.findByEmail(email)) {
    throw new AppError('Email sudah terdaftar.', 409, 'CONFLICT', [{ field: 'email', message: 'Email sudah terdaftar. Masuk dengan email ini atau gunakan Lupa kata sandi.' }]);
  }
  const passwordHash = await hashPassword(password);
  const ttlHours = await settings.get('verify_email_ttl_hours');
  const token = generateToken();
  await prisma.$transaction(async (tx) => {
    const user = await users.create({ name, email, phone, role: 'sekolah', schoolId, passwordHash }, tx);
    await repository.createSecureToken({
      tokenHash: hashToken(token), purpose: 'verify_email', subjectType: 'user', subjectId: user.id,
      expiresAt: new Date(Date.now() + ttlHours * 60 * 60 * 1000),
    }, tx);
    await notifications.enqueue(tx, {
      recipient: email,
      template: 'verifikasi-email',
      data: { name, url: `${env.appBaseUrl}/verifikasi-email?token=${token}`, ttlHours },
      relatedType: 'user',
      relatedId: user.id,
      sensitive: true,
    });
    await audit.log(tx, { entity: 'users', entityId: user.id, action: 'register', newValue: { role: 'sekolah', schoolId }, userId: user.id });
  });
}

export async function verifyEmail(rawToken) {
  const stored = await repository.findSecureToken(hashToken(rawToken), 'verify_email');
  if (!stored || stored.usedAt || stored.expiresAt <= new Date()) {
    throw new AppError('Tautan verifikasi sudah tidak berlaku. Daftar ulang atau hubungi HRD.', 400, 'TOKEN_INVALID');
  }
  await prisma.$transaction(async (tx) => {
    await repository.markSecureTokenUsed(stored.id, tx);
    await users.markEmailVerified(stored.subjectId, tx);
    await notifyPendingSchool(tx, stored.subjectId);
  });
}

// HRD diberi tahu ada akun sekolah yang menunggu persetujuan.
async function notifyPendingSchool(tx, userId) {
  const user = await users.findProfileById(userId, tx);
  for (const hrd of await users.findActiveByRole('hrd', tx)) {
    await notifications.enqueue(tx, {
      recipient: hrd.email,
      template: 'akun-sekolah-menunggu',
      data: { name: hrd.name, pendaftar: user.name, email: user.email, sekolah: user.school?.name ?? '-', url: `${env.appBaseUrl}/akun-sekolah` },
      relatedType: 'user',
      relatedId: user.id,
    });
  }
}

// Masuk dengan Google hanya untuk siswa dan sekolah; staf tetap memakai email dan kata sandi (instruksi bagian 4).
// Email Google yang belum terdaftar dibuatkan akun siswa. Google sudah memverifikasi email, jadi akun ditandai terverifikasi.
// Hasil null: akun sekolah masih menunggu persetujuan HRD.
export async function loginWithGoogle({ email, name }, meta) {
  const existing = await users.findByEmail(email);
  if (existing && !['siswa', 'sekolah'].includes(existing.role)) {
    throw new AppError('Akun staf masuk dengan email dan kata sandi.', 403, 'GOOGLE_NOT_ALLOWED');
  }
  if (existing && !existing.isActive) throw new AppError('Akun ini nonaktif. Hubungi HRD.', 403, 'ACCOUNT_INACTIVE');
  const passwordHash = existing ? null : await hashPassword(generateToken());
  return prisma.$transaction(async (tx) => {
    let user = existing;
    if (!user) {
      const now = new Date();
      user = await users.create({ name, email, role: 'siswa', passwordHash, emailVerifiedAt: now, approvedAt: now }, tx);
      await audit.log(tx, { entity: 'users', entityId: user.id, action: 'create', newValue: { role: 'siswa', via: 'google' }, userId: user.id });
    } else if (!user.emailVerifiedAt) {
      await users.markEmailVerified(user.id, tx);
      if (user.role === 'sekolah') await notifyPendingSchool(tx, user.id);
    }
    if (!user.approvedAt) return null;
    await users.updateLastLogin(user.id, tx);
    return issueSession(user, meta, tx);
  });
}

// Setelah kata sandi tersimpan pengguna langsung masuk, kecuali akunnya nonaktif atau masih menunggu persetujuan HRD;
// untuk akun seperti itu hasilnya null dan pengguna diarahkan ke halaman masuk.
export async function resetPassword(rawToken, password, meta) {
  const stored = await repository.findSecureToken(hashToken(rawToken), 'reset_password');
  if (!stored || stored.usedAt || stored.expiresAt <= new Date()) {
    throw new AppError('Tautan atur ulang kata sandi sudah tidak berlaku. Minta tautan baru dari halaman masuk.', 400, 'TOKEN_INVALID');
  }
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    await repository.markSecureTokenUsed(stored.id, tx);
    // Tautan dikirim ke email akun, jadi berhasil memakainya membuktikan email itu milik pengguna.
    await users.updatePassword(stored.subjectId, passwordHash, tx);
    await users.markEmailVerified(stored.subjectId, tx);
    await repository.revokeAllRefreshTokens(stored.subjectId, tx);
    await audit.log(tx, { entity: 'users', entityId: stored.subjectId, action: 'reset_password', userId: stored.subjectId });
    const user = await users.findById(stored.subjectId, tx);
    if (!user.isActive || !user.approvedAt) return null;
    await users.updateLastLogin(user.id, tx);
    return issueSession(user, meta, tx);
  });
}
