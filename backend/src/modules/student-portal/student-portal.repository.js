import { prisma } from '../../config/prisma.js';

const named = { select: { name: true } };

// Semua entri pengajuan milik satu akun siswa, terbaru di atas. Data peserta hanya yang belum dihapus.
export const findByUser = (userId) => prisma.applicationStudent.findMany({
  where: { userId },
  orderBy: { createdAt: 'desc' },
  include: {
    major: named,
    application: {
      select: {
        noRegistrasi: true, submittedAt: true, source: true, school: named,
        request: { select: { periodeMulai: true, periodeSelesai: true, division: named, workshop: named } },
      },
    },
    interviews: { orderBy: { scheduledAt: 'desc' }, take: 1, select: { scheduledAt: true, zoomUrl: true, status: true } },
    participant: {
      select: {
        id: true, kodePeserta: true, status: true, tanggalMasuk: true, tanggalSelesai: true, deletedAt: true, division: named, workshop: named,
      },
    },
  },
});

export const findOwnedEntry = (id, userId) => prisma.applicationStudent.findFirst({
  where: { id, userId },
  select: { participant: { select: { id: true, deletedAt: true } } },
});

// Data pendaftar dari pengajuan terbaru, untuk mengisi otomatis formulir daftar mandiri berikutnya.
export const findLatestApplicant = (userId) => prisma.applicationStudent.findFirst({
  where: { userId },
  orderBy: { createdAt: 'desc' },
  select: { nama: true, phone: true, nisnNim: true, majorId: true, application: { select: { schoolId: true } } },
});
