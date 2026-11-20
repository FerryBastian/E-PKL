import { prisma } from '../../config/prisma.js';
import { fromDateString, toDateString } from '../../utils/dates.js';
import { toParticipant } from '../participants/participants.repository.js';

const requestSelect = {
  id: true, nomor: true, jumlah: true, status: true, periodeMulai: true, periodeSelesai: true, divisionId: true, workshopId: true,
  division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
};
const listInclude = {
  major: { select: { id: true, name: true } },
  application: {
    select: {
      id: true, noRegistrasi: true, source: true, submittedAt: true, contactName: true, contactEmail: true, contactPhone: true,
      school: { select: { id: true, name: true } }, request: { select: { ...requestSelect, majors: { select: { majorId: true } } } },
    },
  },
  interviews: { orderBy: { scheduledAt: 'desc' }, take: 1, select: { id: true, scheduledAt: true, status: true } },
  // Daftar Pendaftaran mandiri (2026-11-17): kategori, jenjang dan semester atau kelas, telepon instansi, CV, dan KTM; kosong untuk pelamar dari instansi.
  studentDetail: { select: { kategori: true, jenjang: true, semester: true, kelas: true, teleponInstansi: true, cv: { select: { id: true, originalName: true } }, ktm: { select: { id: true, originalName: true } } } },
};
const detailInclude = {
  ...listInclude,
  application: { select: { ...listInclude.application.select, surat: { select: { id: true, originalName: true, size: true } } } },
  interviews: { orderBy: { scheduledAt: 'desc' }, include: { interviewer: { select: { id: true, name: true } } } },
  // Lamaran mahasiswa mandiri (2026-11-11): CV, KTM, transkrip, dan isian lamaran untuk HRD.
  studentDetail: {
    include: {
      cv: { select: { id: true, originalName: true, size: true } },
      ktm: { select: { id: true, originalName: true, size: true } },
      transkrip: { select: { id: true, originalName: true, size: true } },
    },
  },
  participant: {
    select: {
      id: true, kodePeserta: true, status: true, tanggalMasuk: true, tanggalSelesai: true,
      division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
    },
  },
};

// `jurusanUtama` (2026-11-20): apakah jurusan pendaftar termasuk jurusan kuota. Semua jurusan boleh mendaftar, jadi ini
// hanya penanda untuk HRD saat menyeleksi.
const toApplicant = (row) => row && ({
  ...row,
  jurusanUtama: row.application.request.majors.some((m) => m.majorId === row.majorId),
  application: {
    ...row.application,
    request: (({ majors: _majors, ...request }) => ({ ...request, periodeMulai: toDateString(request.periodeMulai), periodeSelesai: toDateString(request.periodeSelesai) }))(row.application.request),
  },
  participant: row.participant ? toParticipant(row.participant) : row.participant,
  ...(row.studentDetail ? {
    studentDetail: {
      // Daftar hanya memilih sebagian kolom (listInclude), jadi IPK dan periode diubah hanya bila ikut dipilih.
      ...row.studentDetail,
      ...('ipk' in row.studentDetail ? { ipk: row.studentDetail.ipk === null ? null : Number(row.studentDetail.ipk) } : {}),
      ...('periodeMulai' in row.studentDetail ? { periodeMulai: toDateString(row.studentDetail.periodeMulai), periodeSelesai: toDateString(row.studentDetail.periodeSelesai) } : {}),
    },
  } : {}),
});

export const findMany = async (where, page) => {
  const [rows, total] = await prisma.$transaction([
    prisma.applicationStudent.findMany({ where, ...page, include: listInclude }),
    prisma.applicationStudent.count({ where }),
  ]);
  return [rows.map(toApplicant), total];
};
// Urutan prioritas pelamar (permintaan pengguna 2026-11-14): yang masih diproses di atas (Pengajuan Masuk, lalu Interview), yang
// sudah diputuskan di bawah (Diterima, lalu Ditolak); di tiap status yang terlama diajukan dulu. Urutan enum di database tidak
// cocok dan Prisma tidak bisa mengurutkan menurut daftar sendiri, jadi id, status, dan waktu pengajuan semua yang cocok
// diurutkan di sini, lalu baris lengkap untuk satu halaman diambil. `reverse` membalik seluruh urutan.
export const PRIORITY = ['pengajuan_masuk', 'interview', 'diterima', 'ditolak'];
export const findManyByPriority = async (where, { page, limit }, reverse = false) => {
  const rows = await prisma.applicationStudent.findMany({ where, select: { id: true, status: true, application: { select: { submittedAt: true } } } });
  const rank = new Map(PRIORITY.map((status, i) => [status, i]));
  rows.sort((a, b) => rank.get(a.status) - rank.get(b.status) || a.application.submittedAt - b.application.submittedAt || a.id - b.id);
  if (reverse) rows.reverse();
  const ids = rows.slice((page - 1) * limit, page * limit).map((row) => row.id);
  const found = new Map((await prisma.applicationStudent.findMany({ where: { id: { in: ids } }, include: listInclude })).map((row) => [row.id, row]));
  return [ids.map((id) => toApplicant(found.get(id))), rows.length];
};
// Baris minimal untuk mengelompokkan pelamar per kuota; hanya status, kuota (beserta statusnya), dan waktu pengajuan.
export const findGroupRows = (where) => prisma.applicationStudent.findMany({
  where, select: { status: true, application: { select: { requestId: true, submittedAt: true, request: { select: { status: true } } } } },
});
// Baris minimal untuk mengelompokkan pelamar per instansi: status, pengajuan, instansi, dan waktu pengajuan.
export const findSchoolGroupRows = (where) => prisma.applicationStudent.findMany({
  where, select: { status: true, applicationId: true, application: { select: { submittedAt: true, school: { select: { id: true, name: true, city: true } } } } },
});
export const findRequests = async (ids) => (await prisma.placementRequest.findMany({ where: { id: { in: ids } }, select: requestSelect }))
  .map((r) => ({ ...r, periodeMulai: toDateString(r.periodeMulai), periodeSelesai: toDateString(r.periodeSelesai) }));
export const findNames = (ids) => prisma.applicationStudent.findMany({ where: { id: { in: ids } }, select: { id: true, nama: true } });
export const findById = async (id, db = prisma) => toApplicant(await db.applicationStudent.findUnique({ where: { id }, include: detailInclude }));
export const updateStatusIf = (id, from, data, db) => db.applicationStudent.updateMany({ where: { id, status: { in: from } }, data });

export const findInterview = (id, db = prisma) => db.interview.findUnique({ where: { id } });
export const createInterview = (data, db) => db.interview.create({ data });
export const updateInterview = (id, data, db) => db.interview.update({ where: { id }, data });
export const supersedeScheduled = (applicationStudentId, db) => db.interview.updateMany({
  where: { applicationStudentId, status: 'dijadwalkan' },
  data: { status: 'dijadwal_ulang' },
});

// Kunci baris pengajuan kebutuhan selama transaksi penerimaan (instruksi 7.1). Prisma Client tidak punya FOR UPDATE.
export const lockRequest = async (requestId, tx) => {
  const [row] = await tx.$queryRaw`SELECT id, jumlah, status::text AS status FROM placement_requests WHERE id = ${requestId} FOR UPDATE`;
  return row;
};

export const periodRange = (month) => {
  const [y, m] = month.split('-').map(Number);
  return { gte: fromDateString(`${month}-01`), lt: fromDateString(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`) };
};
