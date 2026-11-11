import { prisma } from '../../config/prisma.js';
import { currentCompanyId, runWithCompany } from '../../utils/company-context.js';

const profileInclude = {
  division: { select: { id: true, name: true } },
  workshop: { select: { id: true, name: true } },
  school: { select: { id: true, name: true } },
  company: { select: { id: true, kode: true, nama: true, namaSingkat: true, tema: true } },
  // Akun mahasiswa: profil sudah diisi atau belum (dipakai guard frontend), tanpa data pribadinya.
  studentProfile: { select: { id: true } },
};
const listSelect = {
  id: true, name: true, email: true, phone: true, role: true, isActive: true, emailVerifiedAt: true, approvedAt: true, lastLoginAt: true, createdAt: true,
  divisionId: true, workshopId: true, schoolId: true, companyId: true, ...profileInclude,
};

// Status peserta yang masih berjalan, dari Menunggu Data sampai Aktif.
export const RUNNING_PARTICIPANT = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'];
// Mahasiswa yang lamaran mandirinya sudah diterima dan magangnya belum berakhir, di perusahaan mana pun (2026-11-11).
// Selama itu ia tidak bisa melamar lowongan lain, dan menu Cari lowongan disembunyikan.
export const findRunningInternship = (userId, db = prisma) => runWithCompany(null, () => db.participant.findFirst({
  where: { status: { in: RUNNING_PARTICIPANT }, applicant: { application: { submittedByUserId: userId, source: 'siswa' } } },
  select: { id: true, company: { select: { nama: true, namaSingkat: true } } },
}));

export const findByEmail = (email, db = prisma) => db.user.findUnique({ where: { email } });
export const findById = (id, db = prisma) => db.user.findUnique({ where: { id } });
export const findProfileById = (id, db = prisma) => db.user.findUnique({ where: { id }, include: profileInclude });
export const updateLastLogin = (id, db = prisma) => db.user.update({ where: { id }, data: { lastLoginAt: new Date() } });
export const updatePassword = (id, passwordHash, db = prisma) => db.user.update({ where: { id }, data: { passwordHash } });
export const markEmailVerified = (id, db = prisma) => db.user.updateMany({ where: { id, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });

export const findSwitchTargets = (actorId, db = prisma) => db.user.findMany({
  where: { id: { not: actorId }, isActive: true, canSwitchRole: false },
  include: profileInclude,
  orderBy: [{ role: 'asc' }, { name: 'asc' }],
});
// HRD dan Divisi milik satu perusahaan: selama ada perusahaan aktif, hanya akun perusahaan itu yang dicari (penerima notifikasi).
export const findActiveByRole = (role, db = prisma) => db.user.findMany({
  where: { role, isActive: true, ...(['hrd', 'divisi'].includes(role) && currentCompanyId() ? { companyId: currentCompanyId() } : {}) },
  select: { id: true, name: true, email: true },
});

export const findMany = (where, page) => prisma.$transaction([
  prisma.user.findMany({ where, ...page, select: listSelect }),
  prisma.user.count({ where }),
]);
export const findListItem = (id, db = prisma) => db.user.findUnique({ where: { id }, select: listSelect });
export const create = (data, db) => db.user.create({ data });
export const update = (id, data, db) => db.user.update({ where: { id }, data });

export const toProfile = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  division: user.division ?? null,
  workshop: user.workshop ?? null,
  school: user.school ?? null,
  company: user.company ?? null,
  ...(user.role === 'mahasiswa' ? { studentProfile: Boolean(user.studentProfile) } : {}),
});
