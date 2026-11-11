import { randomBytes } from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import * as audit from '../audit/audit.service.js';
import * as authRepository from '../auth/auth.repository.js';
import { hashPassword, sendPasswordLink } from '../auth/auth.service.js';
import * as references from '../references/references.repository.js';
import * as settings from '../references/settings.service.js';
import * as repository from './users.repository.js';

const invalid = (field, message) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', [{ field, message }]);

// Akun divisi wajib terikat ke satu divisi aktif dan boleh terikat ke satu workshop di divisi itu; admin, HRD, dan
// pemohon tidak terikat. Workshop lama yang tidak lagi cocok (divisi diganti tanpa memilih workshop) dilepas diam-diam;
// workshop yang dipilih di form tetapi tidak cocok ditolak.
async function normalizeAssignment({ role, divisionId, workshopId, workshopFromBody = true }) {
  if (role !== 'divisi') return { divisionId: null, workshopId: null, schoolId: null };
  if (!divisionId) throw invalid('divisionId', 'Pilih divisi untuk akun Divisi.');
  const division = await references.findDivisionById(divisionId);
  if (!division?.isActive) throw invalid('divisionId', 'Divisi tidak ditemukan atau sudah nonaktif.');
  if (!workshopId) return { divisionId, workshopId: null, schoolId: null };
  const workshop = await references.findWorkshopById(workshopId);
  if (workshop?.isActive && workshop.divisionId === divisionId) return { divisionId, workshopId, schoolId: null };
  if (!workshopFromBody) return { divisionId, workshopId: null, schoolId: null };
  throw invalid('workshopId', 'Pilih workshop aktif di divisi akun ini.');
}

const auditFields = (user) => ({
  companyId: user.companyId, role: user.role, divisionId: user.divisionId, workshopId: user.workshopId, schoolId: user.schoolId, isActive: user.isActive, name: user.name, phone: user.phone,
});

// HRD dan Divisi milik satu perusahaan (docs/multi-perusahaan.md): daftar memuat akun perusahaan aktif, ditambah akun admin
// dan instansi yang dipakai bersama.
const STAFF_ROLES = ['hrd', 'divisi'];
const companyOf = (role, actor) => (STAFF_ROLES.includes(role) ? actor.companyId : null);

export async function list(query, actor) {
  const where = { OR: [{ role: { notIn: STAFF_ROLES } }, { companyId: actor.companyId ?? -1 }] };
  if (query.role) where.role = query.role;
  if (query.isActive !== undefined) where.isActive = query.isActive;
  if (query.search) {
    where.AND = [{ OR: [{ name: { contains: query.search, mode: 'insensitive' } }, { email: { contains: query.search, mode: 'insensitive' } }] }];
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
      name: body.name, email: body.email, phone: body.phone ?? null, role: body.role, companyId: companyOf(body.role, actor), ...assignment, passwordHash, createdBy: actor.id, approvedAt: new Date(), approvedBy: actor.id,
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
  if (['pemohon', 'mahasiswa'].includes(current.role) && body.role && body.role !== current.role) throw invalid('role', 'Peran akun instansi atau mahasiswa tidak bisa diubah karena pengajuannya tertaut ke akun ini.');

  const role = body.role ?? current.role;
  const assignment = await normalizeAssignment({
    role,
    divisionId: body.divisionId !== undefined ? body.divisionId : current.divisionId,
    workshopId: body.workshopId !== undefined ? body.workshopId : current.workshopId,
    workshopFromBody: body.workshopId !== undefined,
  });
  // Akun yang sudah milik perusahaan tetap di perusahaannya; akun yang baru menjadi HRD atau Divisi masuk ke perusahaan aktif.
  const companyId = STAFF_ROLES.includes(role) ? (current.companyId ?? actor.companyId) : null;
  const data = { ...assignment, role, companyId };
  if (body.name !== undefined) data.name = body.name;
  if (body.phone !== undefined) data.phone = body.phone;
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
