import { prisma } from '../../config/prisma.js';
import { toDateString } from '../../utils/dates.js';

const include = {
  school: { select: { id: true, name: true } },
  // Akun instansi melihat pengajuan ke kedua perusahaan; perusahaannya ditandai di daftar (docs/multi-perusahaan.md).
  company: { select: { kode: true, namaSingkat: true, tema: true } },
  request: {
    select: {
      id: true, nomor: true, periodeMulai: true, periodeSelesai: true,
      division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
    },
  },
  surat: { select: { id: true, originalName: true, mime: true, size: true } },
  students: { include: { major: { select: { id: true, name: true } } }, orderBy: { noRegistrasiPeserta: 'asc' } },
};

export const toApplication = (row) => row && ({
  ...row,
  request: { ...row.request, periodeMulai: toDateString(row.request.periodeMulai), periodeSelesai: toDateString(row.request.periodeSelesai) },
});

// Pengajuan yang tampil di akun instansi: semua pengajuan yang dikirim akun instansi itu, ditambah lamaran mandiri
// mahasiswanya yang sudah diterima (keputusan pengguna 2026-11-11). Lamaran mandiri yang masih diseleksi atau ditolak
// tidak tampil ke kampus.
export const visibleToInstitution = (schoolId) => ({
  schoolId: schoolId ?? -1,
  OR: [{ source: 'sekolah' }, { source: 'siswa', students: { some: { status: 'diterima' } } }],
});

export const isVisibleToInstitution = async (id, schoolId) => Boolean(await prisma.application.count({ where: { id, ...visibleToInstitution(schoolId) } }));

export const findById = async (id, db = prisma) => toApplication(await db.application.findUnique({ where: { id }, include }));

export const findMany = async (where, page) => {
  const [rows, total] = await prisma.$transaction([
    prisma.application.findMany({ where, ...page, include }),
    prisma.application.count({ where }),
  ]);
  return [rows.map(toApplication), total];
};

export const create = ({ students, ...data }, db) => db.application.create({
  data: { ...data, students: { create: students } },
  include: { students: true },
});

// Pengajuan aktif = belum ditolak. Kombinasi NISN/NIM + email dicek per kuota (instruksi 7.3).
export const findActiveDuplicates = (requestId, students, db = prisma) => db.applicationStudent.findMany({
  where: {
    status: { not: 'ditolak' },
    application: { requestId },
    OR: students.map((s) => ({ nisnNim: s.nisnNim, email: s.email })),
  },
  select: { nisnNim: true, email: true, noRegistrasiPeserta: true },
});

export const linkStudentUser = (id, userId, db) => db.applicationStudent.update({ where: { id }, data: { userId } });

export const findStudentForStatus = async (id) => {
  const row = await prisma.applicationStudent.findUnique({
    where: { id },
    include: { major: { select: { name: true } }, application: { include } },
  });
  return row && { ...row, application: toApplication(row.application) };
};
