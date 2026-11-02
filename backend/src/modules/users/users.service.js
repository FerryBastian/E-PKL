import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import * as audit from '../audit/audit.service.js';
import * as authRepository from '../auth/auth.repository.js';
import * as notifications from '../notifications/notifications.service.js';
import { hashPassword, sendPasswordLink } from '../auth/auth.service.js';
import * as references from '../references/references.repository.js';
import * as settings from '../references/settings.service.js';
import * as schools from '../schools/schools.repository.js';
import * as repository from './users.repository.js';

const invalid = (field, message) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', [{ field, message }]);

// Akun divisi wajib terikat ke satu divisi aktif, akun sekolah ke satu sekolah; admin dan HRD tidak terikat.
async function normalizeAssignment({ role, divisionId, schoolId }) {
  if (role === 'divisi') {
    if (!divisionId) throw invalid('divisionId', 'Pilih divisi untuk akun Divisi.');
    const division = await references.findDivisionById(divisionId);
    if (!division?.isActive) throw invalid('divisionId', 'Divisi tidak ditemukan atau sudah nonaktif.');
    return { divisionId, schoolId: null };
  }
  if (role === 'sekolah') {
    if (!schoolId) throw invalid('schoolId', 'Pilih sekolah untuk akun Sekolah.');
    const school = await schools.findActiveById(schoolId);
    if (!school) throw invalid('schoolId', 'Sekolah tidak ditemukan.');
    return { divisionId: null, schoolId };
  }
  return { divisionId: null, schoolId: null };
}

const auditFields = (user) => ({ role: user.role, divisionId: user.divisionId, schoolId: user.schoolId, isActive: user.isActive, name: user.name });

export async function list(query) {
  const where = {};
  if (query.role) where.role = query.role;
  if (query.isActive !== undefined) where.isActive = query.isActive;
  if (query.search) {
    where.OR = [{ name: { contains: query.search, mode: 'insensitive' } }, { email: { contains: query.search, mode: 'insensitive' } }];
  }
  const [items, total] = await repository.findMany(where, toPrismaPage(query));
  return { items, meta: pageMeta(query, total) };
}

export async function create(body, actor) {
  if (await repository.findByEmail(body.email)) throw new AppError('Email sudah dipakai akun lain.', 409, 'CONFLICT', [{ field: 'email', message: 'Email sudah dipakai akun lain.' }]);
  const assignment = await normalizeAssignment(body);
  const ttlHours = await settings.get('account_invite_ttl_hours');
  // Kata sandi acak yang tidak diketahui siapa pun; pengguna membuat kata sandinya sendiri lewat tautan email.
  const passwordHash = await hashPassword(randomBytes(32).toString('base64url'));
  const id = await prisma.$transaction(async (tx) => {
    const user = await repository.create({
      name: body.name, email: body.email, role: body.role, ...assignment, passwordHash, createdBy: actor.id, approvedAt: new Date(), approvedBy: actor.id,
    }, tx);
    await audit.log(tx, { entity: 'users', entityId: user.id, action: 'create', newValue: auditFields(user), userId: actor.id });
    await sendPasswordLink(tx, user, { template: 'akun-baru', ttlMinutes: ttlHours * 60, createdBy: actor.id });
    return user.id;
  });
  return repository.findListItem(id);
}

export async function update(id, body, actor) {
  const current = await repository.findById(id);
  if (!current) throw new AppError('Pengguna tidak ditemukan.', 404, 'NOT_FOUND');
  if (id === actor.id && body.role && body.role !== current.role) throw invalid('role', 'Anda tidak bisa mengubah peran akun sendiri.');
  if (id === actor.id && body.isActive === false) throw invalid('isActive', 'Anda tidak bisa menonaktifkan akun sendiri.');
  if (current.role === 'siswa' && body.role && body.role !== 'siswa') throw invalid('role', 'Peran akun siswa tidak bisa diubah karena pengajuannya tertaut ke akun ini.');

  const role = body.role ?? current.role;
  const assignment = await normalizeAssignment({
    role,
    divisionId: body.divisionId !== undefined ? body.divisionId : current.divisionId,
    schoolId: body.schoolId !== undefined ? body.schoolId : current.schoolId,
  });
  const data = { ...assignment, role };
  if (body.name !== undefined) data.name = body.name;
  if (body.isActive !== undefined) data.isActive = body.isActive;

  await prisma.$transaction(async (tx) => {
    const updated = await repository.update(id, data, tx);
    if (current.isActive && !updated.isActive) await authRepository.revokeAllRefreshTokens(id, tx);
    await audit.log(tx, { entity: 'users', entityId: id, action: 'update', oldValue: auditFields(current), newValue: auditFields(updated), userId: actor.id });
  });
  return repository.findListItem(id);
}

export async function resendPasswordLink(id, actor) {
  const user = await repository.findById(id);
  if (!user) throw new AppError('Pengguna tidak ditemukan.', 404, 'NOT_FOUND');
  if (!user.isActive) throw new AppError('Akun nonaktif. Aktifkan akun dulu sebelum mengirim tautan.', 409, 'INVALID_STATE');
  const ttlHours = await settings.get('account_invite_ttl_hours');
  await prisma.$transaction((tx) => sendPasswordLink(tx, user, { template: 'akun-baru', ttlMinutes: ttlHours * 60, createdBy: actor.id }));
}

export const listPendingSchoolAccounts = () => repository.findPendingSchoolAccounts();

async function getPending(id) {
  const user = await repository.findById(id);
  if (!user || user.role !== 'sekolah' || !user.isActive || user.approvedAt || !user.emailVerifiedAt) {
    throw new AppError('Akun tidak ditemukan atau sudah diproses.', 404, 'NOT_FOUND');
  }
  return user;
}

export async function approveSchoolAccount(id, actor) {
  const user = await getPending(id);
  await prisma.$transaction(async (tx) => {
    await repository.update(id, { approvedAt: new Date(), approvedBy: actor.id }, tx);
    await audit.log(tx, { entity: 'users', entityId: id, action: 'approve', userId: actor.id });
    await notifications.enqueue(tx, {
      recipient: user.email, template: 'akun-sekolah-disetujui', data: { name: user.name, url: `${env.appBaseUrl}/masuk` }, relatedType: 'user', relatedId: id,
    });
  });
}

export async function rejectSchoolAccount(id, alasan, actor) {
  const user = await getPending(id);
  await prisma.$transaction(async (tx) => {
    await repository.update(id, { isActive: false }, tx);
    await audit.log(tx, { entity: 'users', entityId: id, action: 'reject', reason: alasan, userId: actor.id });
    await notifications.enqueue(tx, {
      recipient: user.email, template: 'akun-sekolah-ditolak', data: { name: user.name, alasan }, relatedType: 'user', relatedId: id,
    });
  });
}
