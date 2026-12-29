import { prisma } from '../../config/prisma.js';
import { fromDateString, toDateString } from '../../utils/dates.js';

const DATE_FIELDS = ['periodeMulai', 'periodeSelesai', 'batasPendaftaran'];

const include = {
  division: { select: { id: true, name: true, kompetensiKeahlian: true } },
  workshop: { select: { id: true, name: true, kompetensiKeahlian: true } },
  pic: { select: { id: true, name: true, email: true } },
  reviewer: { select: { id: true, name: true } },
  closer: { select: { id: true, name: true } },
  majors: { include: { major: { select: { id: true, name: true } } }, orderBy: { major: { name: 'asc' } } },
};

// Kolom tanggal keluar sebagai "YYYY-MM-DD"; jurusan diratakan menjadi [{ id, name }].
export function toRequest(row) {
  if (!row) return row;
  const out = { ...row, majors: row.majors.map((m) => m.major) };
  for (const field of DATE_FIELDS) out[field] = toDateString(row[field]);
  return out;
}

function toData(data) {
  const out = { ...data };
  for (const field of DATE_FIELDS) if (field in data) out[field] = fromDateString(data[field]);
  return out;
}

export const findMany = async (where, page) => {
  const [rows, total] = await prisma.$transaction([
    prisma.placementRequest.findMany({ where, ...page, include }),
    prisma.placementRequest.count({ where }),
  ]);
  return [rows.map(toRequest), total];
};

// Urutan prioritas daftar (permintaan pengguna 2026-11-14): kebutuhan yang masih berjalan di atas, yang sudah terpenuhi atau
// ditolak di bawah, dan terbaru dulu di tiap status. Urutan enum di database tidak cocok dengan urutan ini, dan Prisma tidak
// bisa mengurutkan menurut daftar sendiri, jadi id, status, dan waktu ubah semua yang cocok diurutkan di sini (hanya tiga
// kolom kecil), lalu baris lengkap untuk satu halaman diambil. `reverse` membalik seluruh urutan.
export const PRIORITY = ['dibuka', 'disetujui', 'diajukan', 'perlu_revisi', 'draft', 'terpenuhi', 'ditolak'];
// Tab halaman HRD (permintaan pengguna 2026-12-29) dan urutan isinya: yang menunggu keputusan lebih dulu, dan program
// dibuka menurut batas pendaftaran paling awal, karena itulah yang paling lama tertunda.
export const STAGES = { aksi: ['diajukan', 'disetujui'], dibuka: ['dibuka'], divisi: ['perlu_revisi', 'draft'], selesai: ['terpenuhi', 'ditolak'] };
const STAGE_ORDER = Object.values(STAGES).flat();
const deadline = (row) => (row.status === 'dibuka' ? row.batasPendaftaran?.getTime() ?? Infinity : 0);
export const findManyByPriority = async (where, { page, limit }, { reverse = false, byStage = false } = {}) => {
  const rows = await prisma.placementRequest.findMany({ where, select: { id: true, status: true, updatedAt: true, batasPendaftaran: true } });
  const rank = new Map((byStage ? STAGE_ORDER : PRIORITY).map((status, i) => [status, i]));
  const byDeadline = (a, b) => (byStage && deadline(a) !== deadline(b) ? (deadline(a) < deadline(b) ? -1 : 1) : 0);
  rows.sort((a, b) => rank.get(a.status) - rank.get(b.status) || byDeadline(a, b) || b.updatedAt - a.updatedAt || b.id - a.id);
  if (reverse) rows.reverse();
  const ids = rows.slice((page - 1) * limit, page * limit).map((row) => row.id);
  const found = new Map((await prisma.placementRequest.findMany({ where: { id: { in: ids } }, include })).map((row) => [row.id, row]));
  return [ids.map((id) => toRequest(found.get(id))), rows.length];
};

export const findById = async (id, db = prisma) => toRequest(await db.placementRequest.findUnique({ where: { id }, include }));

export const create = async ({ majorIds, ...data }, db) => toRequest(await db.placementRequest.create({
  data: { ...toData(data), majors: { create: majorIds.map((majorId) => ({ majorId })) } },
  include,
}));

export async function update(id, { majorIds, ...data }, db) {
  if (majorIds) {
    await db.placementRequestMajor.deleteMany({ where: { requestId: id } });
    await db.placementRequestMajor.createMany({ data: majorIds.map((majorId) => ({ requestId: id, majorId })) });
  }
  return toRequest(await db.placementRequest.update({ where: { id }, data: toData(data), include }));
}

// Bersyarat pada status lama supaya dua aksi bersamaan (mis. dua HRD menekan Setujui) tidak sama-sama berhasil.
export const updateStatusIf = (id, fromStatus, data, db) => db.placementRequest.updateMany({
  where: { id, status: fromStatus },
  data: toData(data),
});

// Peserta diterima dan pelamar yang belum diputuskan untuk beberapa pengajuan sekaligus: Map id pengajuan ke jumlahnya.
export const PENDING_APPLICANT = ['pengajuan_masuk', 'interview'];
export async function progressOf(ids) {
  const [filled, applications] = await Promise.all([
    prisma.participant.groupBy({ by: ['requestId'], where: { requestId: { in: ids } }, _count: { _all: true } }),
    prisma.application.findMany({
      where: { requestId: { in: ids }, students: { some: { status: { in: PENDING_APPLICANT } } } },
      select: { requestId: true, _count: { select: { students: { where: { status: { in: PENDING_APPLICANT } } } } } },
    }),
  ]);
  const pending = new Map();
  for (const a of applications) pending.set(a.requestId, (pending.get(a.requestId) ?? 0) + a._count.students);
  return { terisi: new Map(filled.map((row) => [row.requestId, row._count._all])), pelamarMenunggu: pending };
}

export const countActiveMajors = (ids, db = prisma) => db.major.count({ where: { id: { in: ids }, isActive: true } });
export const findMajorByName = (name, db) => db.major.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } });
export const createMajor = (data, db) => db.major.create({ data });
export const activateMajor = (id, db) => db.major.update({ where: { id }, data: { isActive: true } });

export const findFilterRows = (where) => prisma.placementRequest.findMany({
  where,
  select: { companyId: true, division: { select: { id: true, name: true } }, majors: { select: { major: { select: { id: true, name: true } } } } },
});
