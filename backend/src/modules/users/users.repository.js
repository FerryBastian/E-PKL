import { prisma } from '../../config/prisma.js';
import { currentCompanyId, runWithCompany } from '../../utils/company-context.js';

const profileInclude = {
  division: { select: { id: true, name: true } },
  workshop: { select: { id: true, name: true } },
  school: { select: { id: true, name: true } },
  company: { select: { id: true, kode: true, nama: true, namaSingkat: true, tema: true } },
  // Akun mahasiswa: profil sudah diisi atau belum (dipakai guard frontend), tanpa data pribadinya.
  studentProfile: { select: { id: true, kategori: true, majorId: true } },
};
const listSelect = {
  id: true, name: true, email: true, phone: true, role: true, isActive: true, emailVerifiedAt: true, approvedAt: true, lastLoginAt: true, createdAt: true,
  divisionId: true, workshopId: true, schoolId: true, companyId: true, ...profileInclude,
  // Karyawan dari DBIS (2026-11-13); username dan divisinya untuk kolom daftar Pengguna (2026-11-18).
  dbisId: true, jabatan: true, roleManual: true, dbisUsername: true, dbisDivisi: true,
};

// Status peserta yang masih berjalan, dari Menunggu Data sampai Aktif.
export const RUNNING_PARTICIPANT = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'];
// Mahasiswa yang lamaran mandirinya sudah diterima dan magangnya belum berakhir, di perusahaan mana pun (2026-11-11).
// Selama itu ia tidak bisa melamar lowongan lain, dan menu Cari lowongan disembunyikan.
export const findRunningInternship = (userId, db = prisma) => runWithCompany(null, () => db.participant.findFirst({
  where: { status: { in: RUNNING_PARTICIPANT }, applicant: { application: { submittedByUserId: userId, source: 'siswa' } } },
  select: { id: true, company: { select: { nama: true, namaSingkat: true } } },
}));

// Lamaran mandiri yang masih diseleksi (Pengajuan Masuk atau Interview), di perusahaan mana pun. Mahasiswa hanya boleh
// punya satu lamaran yang sedang diproses; lowongan lain baru bisa dilamar bila lamaran itu ditolak (2026-11-11).
export const PENDING_APPLICANT = ['pengajuan_masuk', 'interview'];
export const findPendingApplication = (userId, db = prisma) => runWithCompany(null, () => db.applicationStudent.findFirst({
  where: { status: { in: PENDING_APPLICANT }, application: { submittedByUserId: userId, source: 'siswa' } },
  orderBy: { id: 'desc' },
  select: {
    id: true,
    noRegistrasiPeserta: true,
    application: {
      select: {
        noRegistrasi: true, requestId: true, company: { select: { nama: true, namaSingkat: true } },
        request: { select: { division: { select: { name: true } }, workshop: { select: { name: true } } } },
      },
    },
  },
}));
export const toPendingApplication = (row) => row && ({
  id: row.id,
  requestId: row.application.requestId,
  // Nomor per orang (REG-…-01), sama dengan yang dilihat HRD dan yang tertulis di email undangan (audit 2026-11-19).
  noRegistrasi: row.noRegistrasiPeserta,
  perusahaan: row.application.company.namaSingkat ?? row.application.company.nama,
  penempatan: [row.application.request.division.name, row.application.request.workshop?.name].filter(Boolean).join(', '),
});

// PIC Divisi aktif yang memegang penempatan (divisi, workshop); workshop kosong berarti PIC tingkat divisi. `exceptId`
// mengecualikan akun yang sedang diperiksa. Satu penempatan hanya punya satu PIC aktif (keputusan pengguna 2026-11-14);
// batas yang sama dijaga indeks unik `users_satu_pic_per_penempatan` di database.
export const findUnitPic = (divisionId, workshopId, exceptId = null, db = prisma) => db.user.findFirst({
  where: { role: 'divisi', isActive: true, divisionId, workshopId: workshopId ?? null, ...(exceptId ? { id: { not: exceptId } } : {}) },
  select: { id: true, name: true, email: true, division: { select: { name: true } }, workshop: { select: { name: true } } },
});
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
  // `kategoriPelamar`: mahasiswa atau siswa SMK/SMA (2026-11-17), null selama profil belum diisi.
  // `jurusanId` (2026-11-19): program PKL yang tidak membuka jurusannya ditandai sebelum dialog lamar dibuka.
  ...(user.role === 'mahasiswa' ? { studentProfile: Boolean(user.studentProfile), kategoriPelamar: user.studentProfile?.kategori ?? null, jurusanId: user.studentProfile?.majorId ?? null } : {}),
  // Akun instansi yang menunggu persetujuan bergabung (2026-11-13): menu data bersama instansi disembunyikan.
  ...(user.role === 'pemohon' ? { institutionPending: Boolean(user.schoolId && !user.schoolVerifiedAt) } : {}),
});
