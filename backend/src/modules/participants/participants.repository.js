import { prisma } from '../../config/prisma.js';
import { runWithCompany } from '../../utils/company-context.js';
import { fromDateString, toDateString } from '../../utils/dates.js';

const DATE_FIELDS = ['tanggalMasuk', 'tanggalSelesai', 'tanggalLahir'];
export const toParticipant = (row) => {
  if (!row) return row;
  const out = { ...row };
  for (const field of DATE_FIELDS) if (field in row) out[field] = toDateString(row[field]);
  return out;
};

export const create = async (data, db) => {
  const out = { ...data };
  for (const field of DATE_FIELDS) if (field in data) out[field] = fromDateString(data[field]);
  return toParticipant(await db.participant.create({ data: out }));
};

// Kuota terisi = semua peserta dari pengajuan ini, termasuk yang keluar di tengah jalan (asumsi instruksi 7.1).
export const countByRequest = (requestId, db = prisma) => db.participant.count({ where: { requestId } });

export const countByRequests = async (requestIds, db = prisma) => {
  const rows = await db.participant.groupBy({ by: ['requestId'], where: { requestId: { in: requestIds } }, _count: { _all: true } });
  return new Map(rows.map((r) => [r.requestId, r._count._all]));
};

const detailInclude = {
  school: { select: { id: true, name: true, type: true } },
  major: { select: { id: true, name: true } },
  division: { select: { id: true, name: true } },
  workshop: { select: { id: true, name: true } },
  applicant: { select: { id: true, noRegistrasiPeserta: true, application: { select: { source: true } } } },
  request: { select: { id: true, nomor: true } },
  documents: { include: { file: { select: { id: true, originalName: true, mime: true, size: true } } }, orderBy: { type: 'asc' } },
};
const listSelect = {
  id: true, kodePeserta: true, nama: true, status: true, tanggalMasuk: true, tanggalSelesai: true, isMinor: true, createdAt: true, updatedAt: true,
  school: { select: { id: true, name: true } }, major: { select: { id: true, name: true } },
  division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
  documents: { select: { type: true, status: true } },
  pic: true, keterangan: true, request: { select: { pic: { select: { name: true } } } },
  // Kolom SERTIFIKAT di tab PKL Berjalan sheet klien: status penilaian akhir yang menjadi dasar sertifikat.
  evaluation: { select: { status: true } },
};
// Data Diri PKL (permintaan klien 2026-11-10): identitas dan tempat PKL, lalu kolom empat kategori (uang saku, BPJS,
// identitas sertifikat, dokumen dan kontak). Satu endpoint untuk keempat tab. NIK dan rekening masih terenkripsi di sini; service yang menyamarkannya.
const dataDiriSelect = {
  id: true, kodePeserta: true, nama: true, status: true, tanggalMasuk: true, tanggalSelesai: true,
  school: { select: { id: true, name: true } }, division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
  noRekening: true, bankName: true, namaPemilikRekening: true, hubunganPemilik: true, butuhUangSaku: true,
  nik: true, namaKtp: true, tanggalLahir: true, phone: true, email: true, statusBpjs: true,
  nisnNim: true, major: { select: { id: true, name: true } }, tempatLahir: true,
  documents: { select: { type: true, status: true } }, alamat: true, phoneWali: true,
};
export const findManyDataDiri = async (where, page) => {
  const [rows, total] = await prisma.$transaction([
    prisma.participant.findMany({ where: { deletedAt: null, ...where }, ...page, select: dataDiriSelect }),
    prisma.participant.count({ where: { deletedAt: null, ...where } }),
  ]);
  return [rows.map(toParticipant), total];
};
// Penanggung jawab di Master Data (permintaan klien 2026-11-10, seperti kolom PENANGGUNG JAWAB di sheet): nama PIC dari
// sheet impor, atau PIC Divisi yang mengajukan kebutuhan peserta.
const withPenanggungJawab = ({ pic, request, ...row }) => ({ ...row, pic, penanggungJawab: pic || request?.pic?.name || null });
// `statusSertifikat`: status penilaian akhir (menunggu_verifikasi, perlu_perbaikan, siap_diunduh), null bila belum dinilai.
const withSertifikat = ({ evaluation, ...row }) => ({ ...row, statusSertifikat: evaluation?.status ?? null });

// Semua kolom untuk unduhan Excel Master Data (tanpa halaman), urut naik: tanggal masuk terlama dulu, lalu nama A sampai Z.
export const findForExport = async (where) => (await prisma.participant.findMany({
  where: { deletedAt: null, ...where },
  include: {
    school: { select: { name: true } }, major: { select: { name: true } }, division: { select: { name: true } }, workshop: { select: { name: true } },
    applicant: { select: { noRegistrasiPeserta: true } }, documents: { select: { type: true, status: true }, orderBy: { type: 'asc' } },
    request: { select: { pic: { select: { name: true } } } }, evaluation: { select: { status: true } },
  },
  orderBy: [{ tanggalMasuk: 'asc' }, { nama: 'asc' }, { id: 'asc' }],
})).map((row) => withSertifikat(withPenanggungJawab(toParticipant(row))));

// PIC dan status sertifikat untuk detail peserta: kolom yang tidak lagi ada di tabel PKL Berjalan (2026-12-29).
export const findRingkasanKerja = async (id) => {
  const row = await prisma.participant.findUnique({
    where: { id }, select: { pic: true, request: { select: { pic: { select: { name: true } } } }, evaluation: { select: { status: true } } },
  });
  const { penanggungJawab, statusSertifikat } = withSertifikat(withPenanggungJawab(row));
  return { penanggungJawab, statusSertifikat };
};

export const findById = async (id, db = prisma) => toParticipant(await db.participant.findFirst({ where: { id, deletedAt: null }, include: detailInclude }));
export const findMany = async (where, page) => {
  const [rows, total] = await prisma.$transaction([
    prisma.participant.findMany({ where: { deletedAt: null, ...where }, ...page, select: listSelect }),
    prisma.participant.count({ where: { deletedAt: null, ...where } }),
  ]);
  return [rows.map((row) => withSertifikat(withPenanggungJawab(toParticipant(row)))), total];
};
export const update = async (id, data, db) => {
  const out = { ...data };
  for (const field of DATE_FIELDS) if (field in data) out[field] = fromDateString(data[field]);
  return db.participant.update({ where: { id }, data: out });
};
export const updateStatusIf = (id, from, data, db) => db.participant.updateMany({ where: { id, status: from }, data });

export const upsertDocument = (participantId, type, fileId, db) => db.participantDocument.upsert({
  where: { participantId_type: { participantId, type } },
  create: { participantId, type, fileId },
  update: { fileId, status: 'diunggah', verifiedBy: null, verifiedAt: null, note: null },
});
export const findDocument = (participantId, type, db = prisma) => db.participantDocument.findUnique({ where: { participantId_type: { participantId, type } } });
export const updateDocument = (id, data, db) => db.participantDocument.update({ where: { id }, data });

export const findForDbisExport = () => prisma.participant.findMany({
  where: { deletedAt: null, dbisStatus: 'belum', status: { in: ['data_lengkap', 'siap_mulai'] } },
  include: { division: { select: { name: true } }, workshop: { select: { name: true } }, school: { select: { name: true } } },
  orderBy: { kodePeserta: 'asc' },
});
export const findByEmail = (email, db = prisma) => db.participant.findFirst({ where: { email, deletedAt: null } });
export const setDbisStatus = (id, value, db) => db.participant.update({
  where: { id },
  data: { dbisStatus: value, dbisActivatedAt: value === 'aktif' ? new Date() : null },
});
export const hasAttended = async (participantId, db = prisma) => (await db.orientationAttendee.count({ where: { participantId, kehadiran: 'hadir' } })) > 0;

// Data PKL Berjalan dan PKL Kunci (instruksi 7.6): irisan rentang tanggal, bukan tabel terpisah.
const reportSelect = {
  id: true, kodePeserta: true, nama: true, status: true, tanggalMasuk: true, tanggalSelesai: true,
  school: { select: { name: true } }, major: { select: { name: true } }, division: { select: { name: true } }, workshop: { select: { name: true } },
};
export const findOverlapping = async ({ start, end, where = {} }, page) => {
  const filter = { deletedAt: null, tanggalMasuk: { lte: fromDateString(end) }, tanggalSelesai: { gte: fromDateString(start) }, ...where };
  const [rows, total] = await prisma.$transaction([
    prisma.participant.findMany({ where: filter, ...page, select: reportSelect }),
    prisma.participant.count({ where: filter }),
  ]);
  return [rows.map(toParticipant), total];
};

export const findIdsForDailyStatus = (status, dateWhere) => prisma.participant.findMany({ where: { deletedAt: null, status, ...dateWhere }, select: { id: true } });
export const findRoutineEnding = (from, to) => prisma.participant.findMany({
  where: { deletedAt: null, status: { in: ['siap_mulai', 'aktif'] }, request: { jenis: 'rutin' }, tanggalSelesai: { gte: fromDateString(from), lte: fromDateString(to) } },
  select: {
    id: true, nama: true, kodePeserta: true, tanggalSelesai: true,
    division: { select: { name: true } }, request: { select: { pic: { select: { id: true, name: true, email: true, isActive: true } } } },
  },
  orderBy: { tanggalSelesai: 'asc' },
});

// Siswa yang PKL-nya diakhiri Dikembalikan karena pelanggaran atau dikeluarkan tidak bisa didaftarkan atau melamar lagi,
// di perusahaan mana pun; instansinya tetap boleh mendaftarkan siswa lain (permintaan pengguna 2026-11-13). Ditarik
// instansi tidak dihitung karena bukan keputusan atas kesalahan siswa. Jenisnya hanya tercatat di audit log status;
// pengembalian tanpa jenis di log ikut dihitung.
// Siswa dikenali dari akun mahasiswanya (`userId`), NISN/NIM di instansi yang sama, atau email. Peserta impor tanpa
// NISN/NIM dan email tidak bisa dikenali.
// Email dicocokkan di instansi yang sama, kecuali `anySchoolEmail` (email akun mahasiswa sendiri dan pemeriksaan HRD).
// Tanpa batas ini akun instansi bisa menebak status disipliner siswa instansi lain lewat email (audit keamanan 2026-11-13).
export async function findBlockingReturns({ userId = null, schoolId = null, students = [], anySchoolEmail = false }) {
  const or = [];
  if (userId) or.push({ applicant: { application: { submittedByUserId: userId, source: 'siswa' } } });
  const emailScope = anySchoolEmail ? {} : { schoolId: schoolId ?? -1 };
  for (const s of students) {
    if (s.nisnNim && schoolId) or.push({ schoolId, nisnNim: s.nisnNim }, { schoolId, applicant: { nisnNim: s.nisnNim } });
    if (s.email) {
      const email = { equals: s.email, mode: 'insensitive' };
      or.push({ ...emailScope, email }, { ...emailScope, applicant: { email } });
    }
  }
  if (!or.length) return [];
  return runWithCompany(null, async () => {
    const rows = await prisma.participant.findMany({
      where: { status: 'dikembalikan', deletedAt: null, OR: or },
      select: {
        id: true, kodePeserta: true, schoolId: true, nisnNim: true, email: true,
        applicant: { select: { nisnNim: true, email: true, application: { select: { submittedByUserId: true, source: true } } } },
        company: { select: { nama: true, namaSingkat: true } },
      },
    });
    if (!rows.length) return [];
    const logs = await prisma.auditLog.findMany({
      where: { entity: 'participants', action: 'status', entityId: { in: rows.map((r) => r.id) } },
      orderBy: { createdAt: 'desc' }, select: { entityId: true, newValue: true },
    });
    return rows.filter((r) => logs.find((l) => l.entityId === r.id && l.newValue?.status === 'dikembalikan')?.newValue?.jenis !== 'ditarik_instansi');
  });
}

// Baris dari findBlockingReturns yang cocok dengan satu siswa di form pendaftaran.
export const returnMatches = (row, student, schoolId) => {
  const same = (a, b) => Boolean(a && b) && a.toLowerCase() === b.toLowerCase();
  return (row.schoolId === schoolId && (row.nisnNim === student.nisnNim || row.applicant?.nisnNim === student.nisnNim))
    || same(row.email, student.email) || same(row.applicant?.email, student.email);
};

// Akun mahasiswa yang pernah dikembalikan: dicek dari akun, NIM di kampus profilnya, dan email akun.
export async function findBlockingReturnForStudent(userId, db = prisma) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, studentProfile: { select: { nim: true, schoolId: true } } } });
  if (!user) return null;
  const [row] = await findBlockingReturns({
    userId, schoolId: user.studentProfile?.schoolId ?? null, students: [{ nisnNim: user.studentProfile?.nim, email: user.email }], anySchoolEmail: true,
  });
  return row ?? null;
}
