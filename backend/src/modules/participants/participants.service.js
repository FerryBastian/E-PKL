import { banks, eWalletNames } from '../../config/banks.js';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { decrypt, encrypt, maskTail } from '../../utils/crypto.js';
import { getCutoffRange } from '../../utils/cutoff.js';
import { addDays, formatDateLong, fromDateString, isDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { statusCounts } from '../../utils/status-counts.js';
import { inUnit, unitWhere } from '../../utils/unit-scope.js';
import { toWhatsappNumber } from '../../utils/phone.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import * as audit from '../audit/audit.service.js';
import * as authRepository from '../auth/auth.repository.js';
import * as files from '../files/files.service.js';
import * as letters from '../letters/letters.service.js';
import { findWhatsappNumber } from '../notifications/notifications.repository.js';
import * as notifications from '../notifications/notifications.service.js';
import * as references from '../references/references.repository.js';
import * as contacts from '../references/hrd-contact.js';
import * as settings from '../references/settings.service.js';
import * as companies from '../companies/companies.service.js';
import * as repository from './participants.repository.js';
import { renderStatementPdf } from './statement.pdf.js';

// State machine instruksi 6.3. Nilai adalah pihak yang menjalankan; status lanjutan (A8) disiapkan untuk HRD.
// Data Lengkap dijalankan sistem sejak 2026-11-20 (tombol Tandai data lengkap dihapus), lihat completeIfReady.
export const TRANSITIONS = {
  menunggu_data: { data_lengkap: 'sistem', mengundurkan_diri: 'hrd', dikembalikan: 'hrd' },
  data_lengkap: { siap_mulai: 'sistem', mengundurkan_diri: 'hrd', dikembalikan: 'hrd' },
  siap_mulai: { aktif: 'sistem', mengundurkan_diri: 'hrd', dikembalikan: 'hrd' },
  aktif: { selesai: 'sistem', mengundurkan_diri: 'hrd', dikembalikan: 'hrd' },
  selesai: {},
  mengundurkan_diri: {},
  dikembalikan: {},
};
export const DOCUMENT_LABELS = {
  kartu_pelajar: 'Kartu pelajar atau KTM', kk: 'Kartu Keluarga', ktp: 'KTP', bpjs_tk: 'Kartu BPJS Ketenagakerjaan', surat_pernyataan: 'Surat pernyataan',
};
const WORK_FIELDS = ['tanggalMasuk', 'tanggalSelesai', 'divisionId', 'workshopId'];
const PERSONAL_FIELDS = ['tempatLahir', 'tanggalLahir', 'alamat', 'phone', 'phoneWali'];

const invalid = (details, message = 'Periksa kembali isian Anda.') => new AppError(message, 400, 'VALIDATION_ERROR', details);
const notFound = () => new AppError('Peserta tidak ditemukan.', 404, 'NOT_FOUND');
const isStaff = (user) => user.role === 'admin' || user.role === 'hrd';

// Kata utuh atau nama utuh tanpa spasi/tanda, supaya "Bank Danamon" tidak dianggap DANA tetapi "Go Pay" tetap tertangkap.
export function isEWallet(name) {
  const compact = name.toLowerCase().replace(/[^a-z]/g, '');
  return eWalletNames.some((wallet) => compact === wallet || new RegExp(`\\b${wallet}\\b`, 'i').test(name));
}

export function ageOn(birthDate, date = today()) {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ty, tm, td] = date.split('-').map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

// Divisi hanya melihat data kerja peserta di divisinya; data pribadi, rekening, dan dokumen hanya untuk HRD dan admin.
function present(participant, user) {
  const work = {
    id: participant.id, kodePeserta: participant.kodePeserta, nama: participant.nama, status: participant.status,
    school: participant.school, major: participant.major, division: participant.division, workshop: participant.workshop,
    tanggalMasuk: participant.tanggalMasuk, tanggalSelesai: participant.tanggalSelesai, pic: participant.pic,
    ...('penanggungJawab' in participant ? { penanggungJawab: participant.penanggungJawab } : {}),
  };
  if (!isStaff(user)) return work;
  const { noRekening, nik, ...rest } = participant;
  return { ...rest, noRekening: decrypt(noRekening), nik: decrypt(nik) };
}

async function getScoped(id, user, db) {
  const participant = await repository.findById(id, db);
  if (!participant || (user.role === 'divisi' && !inUnit(user, participant.divisionId, participant.workshopId))) throw notFound();
  return participant;
}

// Periode PKL (instruksi 7.6; halaman Data PKL digabung ke Master Data 2026-11-10). "2026" = PKL Berjalan tahun itu,
// "2026-10" = PKL Kunci periode cut-off Oktober 2026 (hari awal dan akhir dari settings). Keduanya irisan tanggal, jadi
// peserta yang masuk sebelum rentang atau selesai sesudahnya tetap ikut.
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
async function periodRange(periode) {
  if (!periode) return null;
  if (periode.length === 4) return { jenis: 'tahun', start: `${periode}-01-01`, end: `${periode}-12-31`, judul: `PKL Berjalan ${periode}` };
  const [year, month] = periode.split('-').map(Number);
  const range = getCutoffRange(year, month, await settings.get('cutoff_start_day'), await settings.get('cutoff_end_day'));
  return { jenis: 'cutoff', ...range, judul: `PKL Kunci periode ${MONTHS[month - 1]} ${year}` };
}

// Status peserta di halaman PKL Berjalan: yang sedang PKL dan yang sudah siap masuk, sama dengan isi tab PKL Berjalan di
// sheet klien (impor sheet hanya mengambil peserta yang tanggal selesainya hari ini atau nanti).
const BERJALAN = ['aktif', 'siap_mulai'];
// Jumlah per status untuk tab: di PKL Berjalan hanya status yang memang tampil di halaman itu.
const countsFor = (query, counts) => (query.lingkup === 'berjalan'
  ? Object.fromEntries(Object.entries(counts).filter(([status]) => BERJALAN.includes(status)))
  : counts);

function listWhere(query, user, range = null) {
  const where = {};
  // Akun Divisi dibatasi ke satuan kerjanya (divisi, dan workshop bila akunnya terikat workshop).
  if (user.role === 'divisi') Object.assign(where, unitWhere(user));
  else if (query.divisionId) where.divisionId = query.divisionId;
  if (query.status) where.status = query.status;
  if (query.lingkup === 'berjalan') where.status = query.status ? (BERJALAN.includes(query.status) ? query.status : { in: [] }) : { in: BERJALAN };
  if (query.schoolId) where.schoolId = query.schoolId;
  // PIC yang terikat workshop tidak boleh menggeser pembatasannya lewat saringan workshop.
  if (query.workshopId && !(user.role === 'divisi' && user.workshopId)) where.workshopId = query.workshopId;
  if (query.area) where.workshop = { name: { equals: query.area, mode: 'insensitive' } };
  if (query.majorId) where.majorId = query.majorId;
  if (query.dokumen === 'menunggu' && isStaff(user)) where.documents = { some: { status: 'diunggah' } };
  if (query.dokumen === 'ditolak' && isStaff(user)) Object.assign(where, { status: 'menunggu_data', documents: { some: { status: 'ditolak' } } });
  if (query.selesaiDalam) {
    where.status = { in: ['siap_mulai', 'aktif'] };
    where.tanggalSelesai = { gte: fromDateString(today()), lte: fromDateString(addDays(today(), query.selesaiDalam)) };
  }
  if (query.pembekalan === 'belum') {
    where.status = 'data_lengkap';
    where.orientations = { none: { kehadiran: { in: ['diundang', 'hadir'] } } };
  }
  if (query.search) {
    where.OR = [
      { nama: { contains: query.search, mode: 'insensitive' } },
      { kodePeserta: { contains: query.search, mode: 'insensitive' } },
      ...(isStaff(user) ? [{ nisnNim: { contains: query.search } }] : []),
    ];
  }
  if (query.masukDari || query.masukSampai) {
    where.tanggalMasuk = {
      ...(query.masukDari ? { gte: fromDateString(query.masukDari) } : {}),
      ...(query.masukSampai ? { lte: fromDateString(query.masukSampai) } : {}),
    };
  }
  // Isi satu angkatan (tanggal persis) menang atas rentang; angkatan itu sendiri sudah berada di dalam rentang.
  if (query.tanggalMasuk) where.tanggalMasuk = fromDateString(query.tanggalMasuk);
  if (query.asal) where.importedAt = query.asal === 'impor' ? { not: null } : null;
  if (query.tahap) Object.assign(where, stageWhere(query.tahap));
  if (range) where.AND = [{ tanggalMasuk: { lte: fromDateString(range.end) } }, { tanggalSelesai: { gte: fromDateString(range.start) } }];
  return where;
}

// Tahap kerja untuk halaman Peserta divisi. "Segera selesai" = Aktif dengan tanggal selesai dalam 30 hari (atau sudah
// lewat tetapi belum diproses job harian), saat Divisi memutuskan nilai akhir atau perpanjangan.
export const STAGES = ['segera_selesai', 'berjalan', 'akan_masuk', 'selesai'];
const SOON_DAYS = 30;
function stageWhere(stage) {
  const soon = fromDateString(addDays(today(), SOON_DAYS));
  return {
    akan_masuk: { status: { in: ['menunggu_data', 'data_lengkap', 'siap_mulai'] } },
    segera_selesai: { status: 'aktif', tanggalSelesai: { lte: soon } },
    berjalan: { status: 'aktif', tanggalSelesai: { gt: soon } },
    selesai: { status: { in: ['selesai', 'mengundurkan_diri', 'dikembalikan'] } },
  }[stage];
}

// Jumlah peserta per tahap dengan pembatasan yang sama seperti daftar (Divisi hanya divisinya).
export async function stages(query, user) {
  const where = listWhere({ ...query, tahap: undefined }, user);
  const counts = await Promise.all(STAGES.map((stage) => prisma.participant.count({ where: { deletedAt: null, ...where, ...stageWhere(stage) } })));
  return Object.fromEntries(STAGES.map((stage, i) => [stage, counts[i]]));
}

// Saringan "belum mengunggah dokumen wajib" butuh daftar dokumen wajib dari pengaturan, jadi dipasang di luar listWhere.
async function withDocumentGap(where, query, user) {
  if (query.dokumen !== 'belum_unggah' || !isStaff(user)) return where;
  const { wajib } = await settings.get('participant_documents');
  return { ...where, status: 'menunggu_data', AND: [...(where.AND ?? []), { OR: wajib.length ? wajib.map((type) => ({ documents: { none: { type } } })) : [{ id: -1 }] }] };
}

export async function list(query, user) {
  const range = await periodRange(query.periode);
  const where = await withDocumentGap(listWhere(query, user, range), query, user);
  const [[items, total], counts] = await Promise.all([
    // Nama dan id sebagai pengurut kedua, supaya peserta bertanggal sama tidak berpindah antarhalaman.
    repository.findMany(where, { ...toPrismaPage(query), orderBy: [toPrismaPage(query).orderBy, { nama: 'asc' }, { id: 'asc' }] }),
    statusCounts(prisma.participant, { deletedAt: null, ...where }),
  ]);
  const meta = { ...pageMeta(query, total), statusCounts: countsFor(query, counts), ...(range ? { periode: range } : {}) };
  return { items: items.map((p) => (isStaff(user) ? p : present(p, user))), meta };
}

// Data Diri PKL: saringan dan urutan sama dengan daftar, tetapi NIK dan rekening disamarkan (docs/keamanan.md butir 4);
// nilai lengkap hanya di detail peserta (Tampilkan) dan unduhan Excel.
export async function listDataDiri(query, user) {
  const range = await periodRange(query.periode);
  const where = await withDocumentGap(listWhere(query, user, range), query, user);
  const [[items, total], counts] = await Promise.all([
    repository.findManyDataDiri(where, { ...toPrismaPage(query), orderBy: [toPrismaPage(query).orderBy, { nama: 'asc' }, { id: 'asc' }] }),
    statusCounts(prisma.participant, { deletedAt: null, ...where }),
  ]);
  const masked = items.map(({ nik, noRekening, ...rest }) => ({ ...rest, nik: maskTail(decrypt(nik)), noRekening: maskTail(decrypt(noRekening)) }));
  return { items: masked, meta: { ...pageMeta(query, total), statusCounts: counts, ...(range ? { periode: range } : {}) } };
}

// Unduhan Excel Master Data (review klien butir 1): semua status, dengan filter yang sama seperti daftar di halaman.
// NIK dan rekening ditulis lengkap karena file ini pengganti sheet data diri HRD; setiap unduhan tercatat di audit log
// beserta filter dan jumlah barisnya.
const STATUS_LABELS = {
  menunggu_data: 'Menunggu Data', data_lengkap: 'Data Lengkap', siap_mulai: 'Siap Mulai', aktif: 'Aktif', selesai: 'Selesai',
  mengundurkan_diri: 'Mengundurkan Diri', dikembalikan: 'Dikembalikan',
};
async function describeFilters(query, range) {
  const parts = [];
  if (range) parts.push(`${range.judul} (${formatDateLong(range.start)} sampai ${formatDateLong(range.end)})`);
  if (query.lingkup === 'berjalan' && !query.status) parts.push('status Aktif dan Siap Mulai');
  if (query.status) parts.push(`status ${STATUS_LABELS[query.status]}`);
  if (query.divisionId) parts.push(`divisi ${(await prisma.division.findFirst({ where: { id: query.divisionId }, select: { name: true } }))?.name ?? query.divisionId}`);
  if (query.workshopId) parts.push(`workshop ${(await prisma.workshop.findUnique({ where: { id: query.workshopId }, select: { name: true } }))?.name ?? query.workshopId}`);
  if (query.area) parts.push(`area ${query.area}`);
  if (query.schoolId) parts.push(`sekolah ${(await prisma.school.findUnique({ where: { id: query.schoolId }, select: { name: true } }))?.name ?? query.schoolId}`);
  if (query.majorId) parts.push(`jurusan ${(await prisma.major.findUnique({ where: { id: query.majorId }, select: { name: true } }))?.name ?? query.majorId}`);
  if (query.masukDari && query.masukSampai) parts.push(`masuk ${formatDateLong(query.masukDari)} sampai ${formatDateLong(query.masukSampai)}`);
  else if (query.masukDari) parts.push(`masuk mulai ${formatDateLong(query.masukDari)}`);
  else if (query.masukSampai) parts.push(`masuk sampai ${formatDateLong(query.masukSampai)}`);
  if (query.asal) parts.push(query.asal === 'impor' ? 'data impor sheet' : 'data dari pengajuan');
  if (query.dokumen === 'menunggu') parts.push('dokumen menunggu verifikasi');
  if (query.dokumen === 'belum_unggah') parts.push('belum mengunggah dokumen wajib');
  if (query.dokumen === 'ditolak') parts.push('dokumen ditolak, menunggu unggah ulang');
  if (query.search) parts.push(`pencarian "${query.search}"`);
  return parts.join(', ');
}

export async function exportRows(query, user) {
  const range = await periodRange(query.periode);
  const rows = (await repository.findForExport(listWhere(query, user, range)))
    .map((p) => ({ ...p, nik: decrypt(p.nik), noRekening: decrypt(p.noRekening) }));
  const filters = await describeFilters(query, range);
  await audit.log(prisma, {
    entity: 'participants', action: 'export', newValue: { format: 'xlsx', ...(query.kategori ? { kategori: query.kategori } : {}), filter: filters || null, jumlah: rows.length }, userId: user.id,
  });
  return { rows, filters, range };
}

// Peserta Menunggu Data membawa `kekuranganData` untuk staf: syarat yang belum terpenuhi sebelum otomatis Data Lengkap.
export async function get(id, user) {
  const participant = await getScoped(id, user);
  const shown = present(participant, user);
  if (isStaff(user)) Object.assign(shown, await repository.findRingkasanKerja(participant.id));
  if (isStaff(user) && participant.status === 'menunggu_data') shown.kekuranganData = await missingForComplete(participant);
  return shown;
}

// Perubahan oleh HRD. Tanggal PKL dan penempatan wajib disertai alasan dan tercatat di audit log (instruksi 3 butir 8).
export async function update(id, body, user) {
  const { alasan, ...changes } = body;
  const current = await getScoped(id, user);
  const touchesWork = WORK_FIELDS.some((f) => f in changes);
  // Status akhir tidak punya transisi lagi. Penempatan dan tanggalnya menjadi catatan riwayat; data kontak tetap boleh dibetulkan.
  if (touchesWork && !Object.keys(TRANSITIONS[current.status]).length) {
    throw new AppError('Peserta yang sudah selesai atau sudah diakhiri tidak bisa diubah penempatan atau tanggalnya.', 409, 'INVALID_STATE');
  }
  if (touchesWork && !alasan) throw invalid([{ field: 'alasan', message: 'Tulis alasan perubahan tanggal atau penempatan.' }]);
  const next = { ...current, ...changes };
  if (next.tanggalSelesai <= next.tanggalMasuk) throw invalid([{ field: 'tanggalSelesai', message: 'Tanggal selesai harus setelah tanggal masuk.' }]);
  if ('divisionId' in changes || 'workshopId' in changes) {
    const division = await references.findDivisionById(next.divisionId);
    if (!division?.isActive) throw invalid([{ field: 'divisionId', message: 'Pilih divisi yang aktif.' }]);
    if (next.workshopId) {
      const workshop = await references.findWorkshopById(next.workshopId);
      if (!workshop?.isActive || workshop.divisionId !== next.divisionId) throw invalid([{ field: 'workshopId', message: 'Pilih workshop aktif di divisi tersebut.' }]);
    }
  }
  if ('tanggalLahir' in changes && changes.tanggalLahir) changes.isMinor = ageOn(changes.tanggalLahir) < 18;
  // NIK dan rekening disimpan terenkripsi; audit log hanya mencatatnya tersamar (docs/keamanan.md butir 4).
  const SECRET = ['nik', 'noRekening'];
  const stored = { ...changes };
  for (const key of SECRET) if (key in stored) stored[key] = stored[key] ? encrypt(stored[key]) : null;
  const readable = (source, key) => (SECRET.includes(key) ? maskTail(key in changes && source === next ? changes[key] : decrypt(source[key])) : source[key] ?? null);
  const pick = (source, keys) => Object.fromEntries(keys.filter((k) => k in changes).map((k) => [k, readable(source, k) ?? null]));
  await prisma.$transaction(async (tx) => {
    await repository.update(id, stored, tx);
    const keys = Object.keys(changes).filter((k) => k !== 'isMinor');
    await audit.log(tx, {
      entity: 'participants', entityId: id, action: touchesWork ? 'update_penempatan' : 'update', oldValue: pick(current, keys), newValue: pick(next, keys), reason: alasan || null, userId: user.id,
    });
    await completeIfReady(tx, id, user.id);
  });
  return get(id, user);
}

export async function verifyDocument(id, type, { status, note }, user) {
  if (status === 'ditolak' && !note) throw invalid([{ field: 'note', message: 'Tulis alasan dokumen ditolak agar peserta bisa memperbaikinya.' }]);
  const participant = await getScoped(id, user);
  const document = await repository.findDocument(participant.id, type);
  if (!document) throw new AppError('Dokumen belum diunggah peserta.', 404, 'NOT_FOUND');
  await prisma.$transaction(async (tx) => {
    await repository.updateDocument(document.id, { status, note: note || null, verifiedBy: user.id, verifiedAt: new Date() }, tx);
    await audit.log(tx, { entity: 'participant_documents', entityId: document.id, action: status, newValue: { participantId: id, type }, reason: note || null, userId: user.id });
    if (status === 'terverifikasi') await completeIfReady(tx, id, user.id);
  });
  return get(id, user);
}

// Dokumen yang diunggah lewat form data diri. Sejak 2026-11-20 (permintaan klien) surat pernyataan tidak diunggah di
// form dan bukan syarat Data Lengkap: peserta menandatanganinya di sistem saat pembekalan (signStatement). Isiannya
// (orang tua, uang saku) tetap diisi di form.
async function documentRules(participant) {
  // Form data diri publik berjalan tanpa perusahaan aktif; aturan dokumen mengikuti perusahaan pesertanya.
  const { wajib, opsional } = await settings.get('participant_documents', prisma, { companyId: participant.companyId });
  return { wajib: wajib.filter((type) => type !== STATEMENT), opsional: opsional.filter((type) => type !== STATEMENT) };
}

// Syarat Data Lengkap: semua dokumen wajib terverifikasi, identitas, kontak, dan rekening terisi.
const PERSONAL_LABELS = { tempatLahir: 'tempat lahir', tanggalLahir: 'tanggal lahir', alamat: 'alamat', phone: 'nomor HP' };
const DOCUMENT_GAP = { belum: 'belum diunggah', diunggah: 'belum diverifikasi', ditolak: 'ditolak, menunggu unggah ulang' };
export async function missingForComplete(participant) {
  const { wajib } = await documentRules(participant);
  // Setiap butir berupa kalimat utuh ("Kartu Keluarga belum diverifikasi"), karena digabung ke pesan "Data belum lengkap: …".
  const missing = [];
  for (const [field, label] of Object.entries(PERSONAL_LABELS)) if (!participant[field]) missing.push(`${label} belum diisi`);
  if (participant.isMinor && !participant.phoneWali) missing.push('nomor HP wali belum diisi');
  if (!participant.bankName || !participant.noRekening || !participant.namaPemilikRekening || !participant.hubunganPemilik) missing.push('data rekening belum lengkap');
  for (const type of wajib) {
    const doc = participant.documents.find((d) => d.type === type);
    if (doc?.status !== 'terverifikasi') missing.push(`${DOCUMENT_LABELS[type]} ${DOCUMENT_GAP[doc?.status] ?? DOCUMENT_GAP.belum}`);
  }
  return missing;
}

// Menunggu Data -> Data Lengkap otomatis (2026-11-20, menggantikan tombol Tandai data lengkap): dijalankan setiap kali
// data diri dikirim lewat tautan (dokumennya langsung terverifikasi), dokumen diverifikasi atau diunggah HRD, dan data diri
// diubah HRD. Syaratnya tetap
// missingForComplete. Tanpa pesan ke peserta (2026-11-19); undangan pembekalan tetap menjadi langkah berikutnya.
export async function completeIfReady(tx, participantId, userId = null) {
  const participant = await repository.findById(participantId, tx);
  if (participant?.status !== 'menunggu_data' || (await missingForComplete(participant)).length) return false;
  const { count } = await repository.updateStatusIf(participantId, 'menunggu_data', { status: 'data_lengkap' }, tx);
  if (!count) return false;
  await audit.log(tx, {
    entity: 'participants', entityId: participantId, action: 'status', oldValue: { status: 'menunggu_data' }, newValue: { status: 'data_lengkap' },
    reason: 'Data diri dan dokumen wajib lengkap (otomatis).', userId,
  });
  return true;
}

// "A, B, dan C" untuk daftar dokumen di pesan.
const listText = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')}${items.length > 2 ? ',' : ''} dan ${items.at(-1)}`);

// Form data diri bisa dibuka selama PKL belum berakhir (2026-11-13): Menunggu Data untuk pengisian pertama, status
// berikutnya untuk pembaruan (mis. peserta hasil impor sheet yang datanya belum lengkap). Status tidak berubah karenanya.
const FORM_STATUSES = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'];

// Isian yang masih kosong, disebut di pesan pembaruan supaya peserta tahu apa yang perlu dilengkapi.
function missingItems(participant, wajib) {
  const fields = [
    ['nik', 'NIK'], ['nisnNim', 'NISN/NIM'], ['tempatLahir', 'tempat lahir'], ['tanggalLahir', 'tanggal lahir'], ['alamat', 'alamat'],
    ['phone', 'nomor HP'], ['noRekening', 'nomor rekening'], ['namaOrangTua', 'nama orang tua atau wali'],
  ];
  const items = fields.filter(([key]) => !participant[key]).map(([, label]) => label);
  if (participant.isMinor && !participant.phoneWali) items.push('nomor HP orang tua atau wali');
  for (const type of wajib) {
    const doc = participant.documents?.find((d) => d.type === type);
    if (!doc || doc.status === 'ditolak') items.push(DOCUMENT_LABELS[type] ?? type);
  }
  return items;
}

// Tautan form data diri (sekali pakai). Tautan lama yang belum dipakai dibatalkan. Daftar dokumen di pesan mengikuti
// pengaturan participant_documents dan jenis instansinya (surat pernyataan opsional untuk mahasiswa).
// Sejak 2026-11-13 dikirim ke email bila ada (WhatsApp ikut lewat nomor yang dikenal dari email itu), atau langsung ke
// WhatsApp bila peserta hanya punya nomor HP. Mengembalikan alamat tautan dan ke mana pesannya dikirim, supaya HRD bisa
// menyalin tautan untuk peserta tanpa kontak.
export async function sendDataLink(tx, participant, createdBy = null) {
  const ttlDays = await settings.get('data_form_ttl_days', tx, { companyId: participant.companyId });
  const school = participant.school ?? (participant.schoolId ? await tx.school.findUnique({ where: { id: participant.schoolId }, select: { type: true } }) : null);
  const { wajib, opsional } = await documentRules({ ...participant, school });
  const label = (type) => DOCUMENT_LABELS[type] ?? type;
  const token = generateToken();
  await authRepository.expireUnusedSecureTokens('participant', participant.id, 'data_diri', tx);
  await authRepository.createSecureToken({
    tokenHash: hashToken(token), purpose: 'data_diri', subjectType: 'participant', subjectId: participant.id,
    expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
  }, tx);
  const url = `${env.appBaseUrl}/data-diri/${token}`;
  const first = participant.status === 'menunggu_data';
  const kurang = first ? [] : missingItems(participant, wajib);
  const message = {
    template: first ? 'tautan-data-diri' : 'pembaruan-data-diri',
    data: {
      name: participant.nama, kodePeserta: participant.kodePeserta, url, ttlDays,
      dokumenWajib: listText(wajib.map(label)), dokumenOpsional: opsional.length ? `Bila ada, unggah juga: ${listText(opsional.map(label))}.` : '',
      kurang: kurang.length ? `Yang masih kosong: ${listText(kurang)}.` : '',
    },
    relatedType: 'participant', relatedId: participant.id, createdBy, sensitive: true,
  };
  const whatsappOn = Boolean(env.whatsapp.baseUrl);
  let whatsapp = null;
  if (participant.email) {
    await notifications.enqueue(tx, { ...message, recipient: participant.email });
    whatsapp = whatsappOn ? await findWhatsappNumber(tx, participant.email) : null;
  } else if (whatsappOn && toWhatsappNumber(participant.phone)) {
    whatsapp = toWhatsappNumber(participant.phone);
    await notifications.enqueue(tx, { ...message, channel: 'whatsapp', recipient: whatsapp });
  }
  return { url, email: participant.email ?? null, whatsapp };
}

// Tombol "Minta lengkapi data" di detail peserta (2026-11-13), menggantikan Kirim ulang tautan yang hanya untuk Menunggu Data.
export async function requestDataLink(id, user) {
  const participant = await getScoped(id, user);
  if (!FORM_STATUSES.includes(participant.status)) {
    throw new AppError('Data diri hanya bisa diminta selama PKL peserta belum berakhir.', 409, 'INVALID_STATE');
  }
  return prisma.$transaction(async (tx) => {
    const sent = await sendDataLink(tx, participant, user.id);
    await audit.log(tx, {
      entity: 'participants', entityId: id, action: 'minta_data_diri',
      newValue: { email: Boolean(sent.email), whatsapp: sent.whatsapp ? maskTail(sent.whatsapp) : null }, userId: user.id,
    });
    return sent;
  });
}

async function participantFromToken(rawToken, db = prisma) {
  const stored = await authRepository.findSecureToken(hashToken(rawToken), 'data_diri', db);
  // Tautan yang dikenal menyebut HRD perusahaan pesertanya; tautan asing menyebut HRD setiap perusahaan.
  const known = stored?.subjectType === 'participant' ? await repository.findById(stored.subjectId, db) : null;
  const expired = async () => new AppError(`Tautan ini sudah tidak berlaku. ${await contacts.contactSentence(known?.companyId, ' untuk meminta tautan baru')}`, 404, 'TOKEN_INVALID');
  if (!stored || stored.usedAt || stored.expiresAt <= new Date() || !known) throw await expired();
  const participant = known;
  if (!FORM_STATUSES.includes(participant.status)) {
    const sentence = await contacts.contactSentence(participant.companyId, ' bila ada yang perlu dibetulkan');
    throw new AppError(`Masa PKL Anda sudah berakhir, jadi data diri tidak bisa diubah lagi. ${sentence}`, 409, 'INVALID_STATE');
  }
  return { stored, participant };
}

export async function getForm(rawToken) {
  const { participant } = await participantFromToken(rawToken);
  const docSettings = await documentRules(participant);
  const documentTypes = [...docSettings.wajib.map((t) => ({ type: t, required: true })), ...docSettings.opsional.map((t) => ({ type: t, required: false }))];
  return {
    company: await companies.cardById(participant.companyId),
    kodePeserta: participant.kodePeserta,
    // `pembaruan`: peserta yang PKL-nya sudah berjalan memperbarui datanya; status tidak berubah (2026-11-13).
    mode: participant.status === 'menunggu_data' ? 'lengkapi' : 'pembaruan',
    nama: participant.nama,
    nisnNim: participant.nisnNim,
    email: participant.email,
    sekolah: participant.school.name,
    penempatan: [participant.division.name, participant.workshop?.name].filter(Boolean).join(', '),
    tanggalMasuk: participant.tanggalMasuk,
    tanggalSelesai: participant.tanggalSelesai,
    data: {
      tempatLahir: participant.tempatLahir, tanggalLahir: participant.tanggalLahir, alamat: participant.alamat, phone: participant.phone, phoneWali: participant.phoneWali,
      bankName: participant.bankName, namaPemilikRekening: participant.namaPemilikRekening, hubunganPemilik: participant.hubunganPemilik,
      noRekeningTersimpan: maskTail(decrypt(participant.noRekening)),
      // NIK tersimpan hanya ditampilkan tersamar; kosong saat dikirim berarti tidak diubah.
      nikTersimpan: maskTail(decrypt(participant.nik)),
      namaOrangTua: participant.namaOrangTua, pekerjaanOrangTua: participant.pekerjaanOrangTua,
      butuhUangSaku: yesNo(participant.butuhUangSaku), alasanUangSaku: participant.alasanUangSaku,
    },
    documents: documentTypes.map(({ type, required }) => {
      const doc = participant.documents.find((d) => d.type === type);
      return { type, label: DOCUMENT_LABELS[type], required, status: doc?.status ?? null, note: doc?.note ?? null, fileName: doc?.file.originalName ?? null };
    }),
    banks,
  };
}

// Kiriman form data diri. Dokumen wajib harus sudah ada (diunggah sekarang atau sebelumnya dan tidak ditolak).
// `bodyErrors`: galat isian dari skema (validate deferBody). Digabung dengan pemeriksaan di bawah, satu pesan per isian,
// supaya semua kesalahan tampil dalam satu kali kirim; form ini dibatasi 10 kiriman per 15 menit.
export async function submitForm(rawToken, body, uploads = {}, bodyErrors = []) {
  const { stored, participant } = await participantFromToken(rawToken);
  const details = [...bodyErrors];
  const flagged = new Set(details.map((d) => d.field));
  const flag = (field, message) => {
    if (flagged.has(field)) return;
    flagged.add(field);
    details.push({ field, message });
  };
  const bank = String(body.bankName ?? '').trim();
  if (isEWallet(bank)) {
    flag('bankName', 'Rekening e-wallet tidak diterima. Gunakan rekening bank atas nama sendiri atau orang tua.');
  } else if (!banks.includes(bank)) {
    flag('bankName', 'Pilih bank dari daftar.');
  }
  if (!body.noRekening && !participant.noRekening) flag('noRekening', 'Isi nomor rekening.');
  // Bila skema menolak isiannya, body masih berupa teks mentah: tanggal lahir hanya dihitung bila formatnya benar.
  const validBirth = isDateString(body.tanggalLahir);
  const age = validBirth ? ageOn(body.tanggalLahir) : null;
  if (validBirth && (body.tanggalLahir >= today() || age > 60)) flag('tanggalLahir', 'Periksa kembali tanggal lahir.');
  const isMinor = age !== null && age < 18;
  const waliSetuju = body.persetujuanWali === true || body.persetujuanWali === 'true';
  if (isMinor && !body.phoneWali) flag('phoneWali', 'Peserta di bawah 18 tahun wajib mencantumkan nomor HP orang tua atau wali.');
  if (isMinor && !waliSetuju) flag('persetujuanWali', 'Peserta di bawah 18 tahun wajib menyatakan persetujuan orang tua atau wali.');

  const { wajib, opsional } = await documentRules(participant);
  for (const type of wajib) {
    const existing = participant.documents.find((d) => d.type === type);
    if (!uploads[type] && (!existing || existing.status === 'ditolak')) {
      flag(`dokumen.${type}`, existing ? `${DOCUMENT_LABELS[type]} ditolak HRD. Unggah ulang dokumen yang benar.` : `Unggah ${DOCUMENT_LABELS[type]}.`);
    }
  }
  if (details.length) throw invalid(details);

  // File disimpan setelah semua isian lolos validasi; tipe dan ukuran diperiksa oleh files.store.
  const savedFiles = {};
  for (const type of [...wajib, ...opsional]) {
    if (!uploads[type]) continue;
    try {
      savedFiles[type] = await files.store({ buffer: uploads[type].buffer, originalName: uploads[type].originalname, category: 'dokumen_peserta' });
    } catch (error) {
      throw invalid([{ field: `dokumen.${type}`, message: error.message }]);
    }
  }

  await prisma.$transaction(async (tx) => {
    const fresh = await authRepository.findSecureToken(stored.tokenHash, 'data_diri', tx);
    if (fresh.usedAt) throw new AppError('Tautan ini sudah dipakai. Minta tautan baru ke HRD bila perlu mengubah data.', 409, 'TOKEN_INVALID');
    await authRepository.markSecureTokenUsed(stored.id, tx);
    const data = {
      tempatLahir: body.tempatLahir, tanggalLahir: body.tanggalLahir, alamat: body.alamat, phone: body.phone, phoneWali: body.phoneWali || null,
      bankName: bank, namaPemilikRekening: body.namaPemilikRekening, hubunganPemilik: body.hubunganPemilik, isMinor,
      persetujuanWaliAt: isMinor ? new Date() : null,
      emailVerifiedAt: participant.emailVerifiedAt ?? new Date(),
      namaOrangTua: body.namaOrangTua, pekerjaanOrangTua: body.pekerjaanOrangTua,
      butuhUangSaku: body.butuhUangSaku === 'ya', alasanUangSaku: body.alasanUangSaku || null,
    };
    if (body.noRekening) data.noRekening = encrypt(body.noRekening);
    if (body.nik) data.nik = encrypt(body.nik);
    if (body.nisnNim) data.nisnNim = body.nisnNim;
    await repository.update(participant.id, data, tx);
    // Dokumen dari form data diri langsung terverifikasi (2026-11-20, permintaan pengguna): tanpa persetujuan HRD, sehingga
    // peserta pindah ke Data Lengkap saat form dikirim. Tombol Verifikasi dan Tolak di detail peserta tinggal untuk dokumen
    // lama yang masih berstatus diunggah.
    for (const [type, file] of Object.entries(savedFiles)) {
      const document = await repository.upsertDocument(participant.id, type, file.id, tx);
      await repository.updateDocument(document.id, { status: 'terverifikasi', verifiedBy: null, verifiedAt: new Date(), note: null }, tx);
    }
    await completeIfReady(tx, participant.id);
    await audit.log(tx, {
      entity: 'participants', entityId: participant.id, action: 'data_diri',
      newValue: {
        ...Object.fromEntries(PERSONAL_FIELDS.map((f) => [f, data[f] ?? null])), bankName: bank, noRekening: body.noRekening ? maskTail(body.noRekening) : 'tidak diubah',
        nik: body.nik ? maskTail(body.nik) : 'tidak diubah', nisnNim: body.nisnNim || 'tidak diubah', pembaruan: participant.status !== 'menunggu_data',
        persetujuanWali: isMinor, butuhUangSaku: data.butuhUangSaku, dokumen: Object.keys(savedFiles),
      },
    });
  });
  return { kodePeserta: participant.kodePeserta };
}

// Siap Mulai otomatis bila Data Lengkap, hadir pembekalan, dan DBIS aktif (asumsi instruksi Fase 6).
// Dipanggil di transaksi yang sama dengan perubahan kehadiran atau status DBIS.
export async function promoteIfReady(tx, participantId, userId = null) {
  const participant = await repository.findById(participantId, tx);
  if (participant.status !== 'data_lengkap' || participant.dbisStatus !== 'aktif' || !await repository.hasAttended(participantId, tx)) return false;
  const { count } = await repository.updateStatusIf(participantId, 'data_lengkap', { status: 'siap_mulai' }, tx);
  if (!count) return false;
  await audit.log(tx, {
    entity: 'participants', entityId: participantId, action: 'status', oldValue: { status: 'data_lengkap' }, newValue: { status: 'siap_mulai' },
    reason: 'Hadir pembekalan dan akun DBIS aktif (otomatis).', userId,
  });
  await notifications.enqueue(tx, {
    recipient: participant.email,
    template: 'siap-mulai',
    data: {
      name: participant.nama, kodePeserta: participant.kodePeserta, penempatan: [participant.division.name, participant.workshop?.name].filter(Boolean).join(', '),
      tanggalMasuk: new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${participant.tanggalMasuk}T00:00:00Z`)),
    },
    relatedType: 'participant',
    relatedId: participantId,
  });
  return true;
}

// Status DBIS manual oleh HRD selama integrasi API belum ada (instruksi bagian 8).
export async function setDbisActivation(id, value, user) {
  await prisma.$transaction(async (tx) => {
    const participant = await getScoped(id, user, tx);
    if (participant.dbisStatus === value) return;
    await repository.setDbisStatus(id, value, tx);
    await audit.log(tx, { entity: 'participants', entityId: id, action: 'dbis', oldValue: { dbisStatus: participant.dbisStatus }, newValue: { dbisStatus: value }, userId: user.id });
    if (value === 'aktif') await promoteIfReady(tx, id, user.id);
  });
  return get(id, user);
}

// Jenis surat untuk peserta yang dikembalikan. Alasan HRD ditulis di surat pemberhentian (kolom Kategori Pelanggaran);
// surat pengembalian karena pelanggaran mengikuti template klien yang hanya memuat nama dan divisi.
const END_LETTERS = { ditarik_instansi: 'pengembalian', pelanggaran: 'pengembalian_pelanggaran', dikeluarkan: 'pemberhentian' };

// Mengakhiri PKL sebelum waktunya (A8): Dikembalikan ke sekolah atau Mengundurkan Diri, alasan wajib.
// Dikembalikan membuat surat (pengembalian atau pemberhentian, sesuai `jenis`) berstatus draft untuk diperiksa HRD.
export async function endParticipation(id, { status, jenis, kategori, alasan }, user) {
  await prisma.$transaction(async (tx) => endInTx(tx, await getScoped(id, user, tx), { status, jenis, kategori, alasan }, user.id));
  return get(id, user);
}

// Bagian Akhiri PKL di dalam transaksi pemanggil; dipakai juga oleh hasil nurturing Dikembalikan (2026-11-12).
// `participant` dari repository.findById (memuat jurusan dan divisi untuk surat).
export async function endInTx(tx, participant, { status, jenis, kategori, alasan }, userId) {
  const id = participant.id;
  if (TRANSITIONS[participant.status]?.[status] !== 'hrd') {
    throw new AppError('Peserta yang sudah selesai atau sudah diakhiri tidak bisa diubah lagi.', 409, 'INVALID_TRANSITION');
  }
  const { count } = await repository.updateStatusIf(id, participant.status, { status }, tx);
  if (!count) throw new AppError('Status peserta baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
  await audit.log(tx, {
    entity: 'participants', entityId: id, action: 'status', oldValue: { status: participant.status }, newValue: { status, ...(jenis ? { jenis } : {}), ...(kategori ? { kategori } : {}) }, reason: alasan, userId,
  });
  if (status === 'dikembalikan') {
    await letters.generate(tx, {
      type: END_LETTERS[jenis], status: 'draft', schoolId: participant.schoolId, participantId: id, createdBy: userId, jurusan: participant.major?.name ?? null,
      data: letters.endLetterData(participant, { alasan, kategori, sejak: today() }),
    });
  }
}
// Bisa diakhiri HRD (belum selesai, mundur, atau dikembalikan).
export const canEnd = (status) => TRANSITIONS[status]?.dikembalikan === 'hrd';

// Surat pernyataan PKL (review klien butir 7): surat terisi data siswa. Sejak 2026-11-20 (permintaan klien) peserta
// menandatanganinya di sistem saat pembekalan, dan hasilnya disimpan sebagai dokumen `surat_pernyataan` yang sudah
// terverifikasi. HRD tetap bisa mengunduh surat kosong dan mengunggah scan surat kertas.
const STATEMENT = 'surat_pernyataan';
const yesNo = (value) => (value === true ? 'ya' : value === false ? 'tidak' : null);

async function statementCompany(participant) {
  const company = await prisma.company.findUnique({ where: { id: participant.companyId }, select: { nama: true, kota: true, kodeFormulirPernyataan: true } });
  return { name: company?.nama ?? '', kota: company?.kota ?? '', formCode: company?.kodeFormulirPernyataan ?? null };
}
function statementPeserta(participant, isian = {}) {
  const butuh = isian.butuhUangSaku ?? yesNo(participant.butuhUangSaku);
  return {
    nama: participant.nama, sekolah: participant.school.name,
    tempatLahir: isian.tempatLahir ?? participant.tempatLahir,
    tanggalLahir: (isian.tanggalLahir ?? participant.tanggalLahir) ? formatDateLong(isian.tanggalLahir ?? participant.tanggalLahir) : null,
    alamat: isian.alamat ?? participant.alamat,
    namaOrangTua: isian.namaOrangTua ?? participant.namaOrangTua, pekerjaanOrangTua: isian.pekerjaanOrangTua ?? participant.pekerjaanOrangTua,
    butuhUangSaku: butuh === 'ya' ? true : butuh === 'tidak' ? false : null,
    alasanUangSaku: isian.alasanUangSaku ?? participant.alasanUangSaku,
  };
}
async function statementPdf(participant, isian) {
  return renderStatementPdf({ company: await statementCompany(participant), peserta: statementPeserta(participant, isian) });
}

// Keterangan untuk modal tanda tangan pembekalan; isi suratnya sendiri dibaca dari PDF (statementPreviewPdf).
export async function statementContent(participantId, db = prisma) {
  const participant = await repository.findById(participantId, db);
  if (!participant) throw new AppError('Peserta tidak ditemukan.', 404, 'NOT_FOUND');
  const signed = participant.documents.find((d) => d.type === STATEMENT);
  return {
    nama: participant.nama, tanggal: formatDateLong(today()),
    // Surat yang sudah ada (ditandatangani di pembekalan atau scan kertas dari HRD); tanda tangan baru menggantinya.
    suratPernyataan: signed ? { status: signed.status, fileId: signed.fileId } : null,
  };
}

// PDF surat yang dibaca peserta di modal tanda tangan pembekalan: bertanggal hari ini, belum bertanda tangan. Tampil
// dengan penampil PDF yang sama seperti dokumen lain (permintaan pengguna 2026-11-20).
export async function statementPreviewPdf(participantId) {
  const participant = await repository.findById(participantId);
  if (!participant) throw new AppError('Peserta tidak ditemukan.', 404, 'NOT_FOUND');
  const buffer = await renderStatementPdf({ company: await statementCompany(participant), peserta: statementPeserta(participant), tanggal: formatDateLong(today()) });
  return { kodePeserta: participant.kodePeserta, buffer };
}

// Peserta menandatangani surat di perangkat HRD saat pembekalan (2026-11-20). Surat PDF bertanggal hari ini dengan
// tanda tangannya disimpan sebagai dokumen surat pernyataan yang langsung terverifikasi; tanda tangan ulang menggantinya.
// Dipanggil di transaksi pemanggil (modul pembekalan) setelah kehadiran Hadir dipastikan.
export async function signStatement(tx, participantId, signature, user) {
  const participant = await repository.findById(participantId, tx);
  const pdf = await renderStatementPdf({
    company: await statementCompany(participant), peserta: statementPeserta(participant), tanggal: formatDateLong(today()), tandaTangan: signature,
  });
  const file = await files.storeGenerated({
    buffer: pdf, originalName: `surat-pernyataan-ditandatangani-${participant.kodePeserta}.pdf`, mime: 'application/pdf', ext: 'pdf',
    category: 'dokumen_peserta', uploadedBy: user.id,
  }, tx);
  const document = await repository.upsertDocument(participantId, STATEMENT, file.id, tx);
  await repository.updateDocument(document.id, { status: 'terverifikasi', verifiedBy: user.id, verifiedAt: new Date(), note: null }, tx);
  await audit.log(tx, { entity: 'participant_documents', entityId: document.id, action: 'tanda_tangan_pembekalan', newValue: { participantId, type: STATEMENT }, userId: user.id });
  return file;
}

// Untuk HRD: dari data tersimpan, mis. untuk dicetakkan bagi peserta yang mengisi di kertas.
export async function statementForStaff(id, user) {
  const participant = await getScoped(id, user);
  return { kodePeserta: participant.kodePeserta, buffer: await statementPdf(participant, {}) };
}

// HRD mengunggah dokumen atas nama peserta (mis. scan surat pernyataan peserta lama). Dokumen dari HRD langsung
// terverifikasi; dokumen lama dengan jenis yang sama diganti dan tercatat di audit log.
export async function uploadDocument(id, type, upload, user) {
  if (!upload) throw invalid([{ field: 'file', message: 'Pilih file yang akan diunggah.' }]);
  await getScoped(id, user);
  let file;
  try {
    file = await files.store({ buffer: upload.buffer, originalName: upload.originalname, category: 'dokumen_peserta' });
  } catch (error) {
    throw invalid([{ field: 'file', message: error.message }]);
  }
  await prisma.$transaction(async (tx) => {
    const document = await repository.upsertDocument(id, type, file.id, tx);
    await repository.updateDocument(document.id, { status: 'terverifikasi', verifiedBy: user.id, verifiedAt: new Date(), note: null }, tx);
    await audit.log(tx, { entity: 'participant_documents', entityId: document.id, action: 'unggah_hrd', newValue: { participantId: id, type }, userId: user.id });
    await completeIfReady(tx, id, user.id);
  });
  return get(id, user);
}

