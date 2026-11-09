import { banks, eWalletNames } from '../../config/banks.js';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { decrypt, encrypt, maskTail } from '../../utils/crypto.js';
import { addDays, formatDateLong, fromDateString, toDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { statusCounts } from '../../utils/status-counts.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import * as audit from '../audit/audit.service.js';
import * as authRepository from '../auth/auth.repository.js';
import * as files from '../files/files.service.js';
import * as letters from '../letters/letters.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as references from '../references/references.repository.js';
import * as settings from '../references/settings.service.js';
import * as companies from '../companies/companies.service.js';
import * as repository from './participants.repository.js';

// State machine instruksi 6.3. Nilai adalah pihak yang menjalankan; status lanjutan (A8) disiapkan untuk HRD.
export const TRANSITIONS = {
  menunggu_data: { data_lengkap: 'hrd', mengundurkan_diri: 'hrd', dikembalikan: 'hrd' },
  data_lengkap: { siap_mulai: 'sistem', mengundurkan_diri: 'hrd', dikembalikan: 'hrd' },
  siap_mulai: { aktif: 'sistem', mengundurkan_diri: 'hrd', dikembalikan: 'hrd' },
  aktif: { selesai: 'sistem', mengundurkan_diri: 'hrd', dikembalikan: 'hrd' },
  selesai: {},
  mengundurkan_diri: {},
  dikembalikan: {},
};
export const DOCUMENT_LABELS = { kartu_pelajar: 'Kartu pelajar atau KTM', kk: 'Kartu Keluarga', ktp: 'KTP', bpjs_tk: 'Kartu BPJS Ketenagakerjaan' };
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
  };
  if (!isStaff(user)) return work;
  const { noRekening, nik, ...rest } = participant;
  return { ...rest, noRekening: decrypt(noRekening), nik: decrypt(nik) };
}

async function getScoped(id, user, db) {
  const participant = await repository.findById(id, db);
  if (!participant || (user.role === 'divisi' && participant.divisionId !== user.divisionId)) throw notFound();
  return participant;
}

function listWhere(query, user) {
  const where = {};
  if (user.role === 'divisi') where.divisionId = user.divisionId;
  else if (query.divisionId) where.divisionId = query.divisionId;
  if (query.status) where.status = query.status;
  if (query.schoolId) where.schoolId = query.schoolId;
  if (query.workshopId) where.workshopId = query.workshopId;
  if (query.majorId) where.majorId = query.majorId;
  if (query.dokumen === 'menunggu' && isStaff(user)) where.documents = { some: { status: 'diunggah' } };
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

export async function list(query, user) {
  const where = listWhere(query, user);
  const [[items, total], counts] = await Promise.all([
    repository.findMany(where, toPrismaPage(query)),
    statusCounts(prisma.participant, { deletedAt: null, ...where }),
  ]);
  return { items: items.map((p) => (isStaff(user) ? p : present(p, user))), meta: { ...pageMeta(query, total), statusCounts: counts } };
}

// Unduhan Excel Master Data (review klien butir 1): semua status, dengan filter yang sama seperti daftar di halaman.
// NIK dan rekening ditulis lengkap karena file ini pengganti sheet data diri HRD; setiap unduhan tercatat di audit log
// beserta filter dan jumlah barisnya.
const STATUS_LABELS = {
  menunggu_data: 'Menunggu Data', data_lengkap: 'Data Lengkap', siap_mulai: 'Siap Mulai', aktif: 'Aktif', selesai: 'Selesai',
  mengundurkan_diri: 'Mengundurkan Diri', dikembalikan: 'Dikembalikan',
};
async function describeFilters(query) {
  const parts = [];
  if (query.status) parts.push(`status ${STATUS_LABELS[query.status]}`);
  if (query.divisionId) parts.push(`divisi ${(await prisma.division.findFirst({ where: { id: query.divisionId }, select: { name: true } }))?.name ?? query.divisionId}`);
  if (query.workshopId) parts.push(`workshop ${(await prisma.workshop.findUnique({ where: { id: query.workshopId }, select: { name: true } }))?.name ?? query.workshopId}`);
  if (query.schoolId) parts.push(`sekolah ${(await prisma.school.findUnique({ where: { id: query.schoolId }, select: { name: true } }))?.name ?? query.schoolId}`);
  if (query.majorId) parts.push(`jurusan ${(await prisma.major.findUnique({ where: { id: query.majorId }, select: { name: true } }))?.name ?? query.majorId}`);
  if (query.masukDari && query.masukSampai) parts.push(`masuk ${formatDateLong(query.masukDari)} sampai ${formatDateLong(query.masukSampai)}`);
  else if (query.masukDari) parts.push(`masuk mulai ${formatDateLong(query.masukDari)}`);
  else if (query.masukSampai) parts.push(`masuk sampai ${formatDateLong(query.masukSampai)}`);
  if (query.asal) parts.push(query.asal === 'impor' ? 'data impor sheet' : 'data dari pengajuan');
  if (query.dokumen === 'menunggu') parts.push('dokumen menunggu verifikasi');
  if (query.search) parts.push(`pencarian "${query.search}"`);
  return parts.join(', ');
}

export async function exportRows(query, user) {
  const rows = (await repository.findForExport(listWhere(query, user)))
    .map((p) => ({ ...p, nik: decrypt(p.nik), noRekening: decrypt(p.noRekening) }));
  const filters = await describeFilters(query);
  await audit.log(prisma, {
    entity: 'participants', action: 'export', newValue: { format: 'xlsx', filter: filters || null, jumlah: rows.length }, userId: user.id,
  });
  return { rows, filters };
}

const READY = ['siap_mulai', 'aktif', 'selesai'];

// Master Data per angkatan: satu kelompok per tanggal masuk. Angkatan yang belum masuk di atas, paling dekat lebih dulu,
// karena data dan dokumen harus lengkap sebelum hari pertama; angkatan yang sudah masuk di bawah, terbaru lebih dulu.
// Jumlah per status mengabaikan filter status supaya kepala kelompok selalu menunjukkan kesiapan seluruh angkatan.
export async function groups(query, user) {
  const where = listWhere(query, user);
  const rest = { ...where };
  delete rest.status;
  const rows = await repository.findGroupRows(rest);
  const now = today();
  const byDate = new Map();
  const counts = {};
  for (const row of rows) {
    const date = toDateString(row.tanggalMasuk);
    const group = byDate.get(date) ?? { tanggalMasuk: date, total: 0, statusCounts: {}, dokumenMenunggu: 0, belumSiap: 0 };
    group.statusCounts[row.status] = (group.statusCounts[row.status] ?? 0) + 1;
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    if (!query.status || row.status === query.status) group.total += 1;
    if (row.documents.length) group.dokumenMenunggu += 1;
    if (!READY.includes(row.status) && !['mengundurkan_diri', 'dikembalikan'].includes(row.status)) group.belumSiap += 1;
    byDate.set(date, group);
  }
  const sorted = [...byDate.values()].filter((g) => g.total > 0).sort((a, b) => {
    const aUpcoming = a.tanggalMasuk >= now;
    if (aUpcoming !== (b.tanggalMasuk >= now)) return aUpcoming ? -1 : 1;
    return aUpcoming ? a.tanggalMasuk.localeCompare(b.tanggalMasuk) : b.tanggalMasuk.localeCompare(a.tanggalMasuk);
  });
  const items = sorted.slice((query.page - 1) * query.limit, query.page * query.limit);
  return { items, meta: { ...pageMeta(query, sorted.length), statusCounts: counts } };
}

export const get = async (id, user) => present(await getScoped(id, user), user);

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
  const pick = (source, keys) => Object.fromEntries(keys.filter((k) => k in changes).map((k) => [k, source[k] ?? null]));
  await prisma.$transaction(async (tx) => {
    await repository.update(id, changes, tx);
    const keys = Object.keys(changes).filter((k) => k !== 'isMinor');
    await audit.log(tx, {
      entity: 'participants', entityId: id, action: touchesWork ? 'update_penempatan' : 'update', oldValue: pick(current, keys), newValue: pick(next, keys), reason: alasan || null, userId: user.id,
    });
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
  });
  return get(id, user);
}

// Syarat Data Lengkap: semua dokumen wajib terverifikasi, identitas, kontak, dan rekening terisi.
export async function missingForComplete(participant) {
  const { wajib } = await settings.get('participant_documents');
  const missing = [];
  for (const field of ['tempatLahir', 'tanggalLahir', 'alamat', 'phone']) if (!participant[field]) missing.push(`data ${field}`);
  if (participant.isMinor && !participant.phoneWali) missing.push('nomor HP wali');
  if (!participant.bankName || !participant.noRekening || !participant.namaPemilikRekening || !participant.hubunganPemilik) missing.push('data rekening');
  for (const type of wajib) {
    const doc = participant.documents.find((d) => d.type === type);
    if (doc?.status !== 'terverifikasi') missing.push(`${DOCUMENT_LABELS[type]} terverifikasi`);
  }
  return missing;
}

export async function markDataComplete(id, user) {
  await prisma.$transaction(async (tx) => {
    const participant = await getScoped(id, user, tx);
    if (TRANSITIONS[participant.status]?.data_lengkap !== 'hrd') {
      throw new AppError('Hanya peserta berstatus Menunggu Data yang bisa ditandai Data Lengkap.', 409, 'INVALID_TRANSITION');
    }
    const missing = await missingForComplete(participant);
    if (missing.length) throw new AppError(`Data belum lengkap: ${missing.join(', ')}.`, 409, 'DATA_INCOMPLETE');
    const { count } = await repository.updateStatusIf(id, 'menunggu_data', { status: 'data_lengkap' }, tx);
    if (!count) throw new AppError('Status peserta baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    await audit.log(tx, { entity: 'participants', entityId: id, action: 'status', oldValue: { status: 'menunggu_data' }, newValue: { status: 'data_lengkap' }, userId: user.id });
    await notifications.enqueue(tx, {
      recipient: participant.email, template: 'data-lengkap', data: { name: participant.nama, kodePeserta: participant.kodePeserta },
      relatedType: 'participant', relatedId: id, createdBy: user.id,
    });
  });
  return get(id, user);
}

// Tautan form data diri (sekali pakai). Tautan lama yang belum dipakai dibatalkan.
export async function sendDataLink(tx, participant, createdBy = null) {
  const ttlDays = await settings.get('data_form_ttl_days', tx);
  const token = generateToken();
  await authRepository.expireUnusedSecureTokens('participant', participant.id, 'data_diri', tx);
  await authRepository.createSecureToken({
    tokenHash: hashToken(token), purpose: 'data_diri', subjectType: 'participant', subjectId: participant.id,
    expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
  }, tx);
  await notifications.enqueue(tx, {
    recipient: participant.email,
    template: 'tautan-data-diri',
    data: { name: participant.nama, kodePeserta: participant.kodePeserta, url: `${env.appBaseUrl}/data-diri/${token}`, ttlDays },
    relatedType: 'participant',
    relatedId: participant.id,
    createdBy,
    sensitive: true,
  });
}

export async function resendDataLink(id, user) {
  const participant = await getScoped(id, user);
  if (participant.status !== 'menunggu_data') throw new AppError('Tautan data diri hanya untuk peserta berstatus Menunggu Data.', 409, 'INVALID_STATE');
  if (!participant.email) throw new AppError('Peserta ini belum punya email. Isi email peserta dulu, lalu kirim tautannya.', 409, 'NO_EMAIL');
  await prisma.$transaction((tx) => sendDataLink(tx, participant, user.id));
}

async function participantFromToken(rawToken, db = prisma) {
  const stored = await authRepository.findSecureToken(hashToken(rawToken), 'data_diri', db);
  const contact = await settings.get('hrd_contact');
  const reach = [contact.email, contact.phone].filter(Boolean).join(' atau ');
  const expired = `Tautan ini sudah tidak berlaku. Hubungi HRD${reach ? ` di ${reach}` : ''} untuk meminta tautan baru.`;
  if (!stored || stored.usedAt || stored.expiresAt <= new Date() || stored.subjectType !== 'participant') {
    throw new AppError(expired, 404, 'TOKEN_INVALID');
  }
  const participant = await repository.findById(stored.subjectId, db);
  if (!participant) throw new AppError(expired, 404, 'TOKEN_INVALID');
  if (participant.status !== 'menunggu_data') throw new AppError('Data Anda sudah diverifikasi HRD. Tidak ada yang perlu diisi lagi.', 409, 'INVALID_STATE');
  return { stored, participant };
}

export async function getForm(rawToken) {
  const { participant } = await participantFromToken(rawToken);
  const docSettings = await settings.get('participant_documents');
  const documentTypes = [...docSettings.wajib.map((t) => ({ type: t, required: true })), ...docSettings.opsional.map((t) => ({ type: t, required: false }))];
  return {
    company: await companies.cardById(participant.companyId),
    kodePeserta: participant.kodePeserta,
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
    },
    documents: documentTypes.map(({ type, required }) => {
      const doc = participant.documents.find((d) => d.type === type);
      return { type, label: DOCUMENT_LABELS[type], required, status: doc?.status ?? null, note: doc?.note ?? null, fileName: doc?.file.originalName ?? null };
    }),
    banks,
  };
}

// Kiriman form data diri. Dokumen wajib harus sudah ada (diunggah sekarang atau sebelumnya dan tidak ditolak).
export async function submitForm(rawToken, body, uploads = {}) {
  const { stored, participant } = await participantFromToken(rawToken);
  const details = [];
  const bank = String(body.bankName ?? '').trim();
  if (isEWallet(bank)) {
    details.push({ field: 'bankName', message: 'Rekening e-wallet tidak diterima. Gunakan rekening bank atas nama sendiri atau orang tua.' });
  } else if (!banks.includes(bank)) {
    details.push({ field: 'bankName', message: 'Pilih bank dari daftar.' });
  }
  if (!body.noRekening && !participant.noRekening) details.push({ field: 'noRekening', message: 'Isi nomor rekening.' });
  const age = ageOn(body.tanggalLahir);
  if (body.tanggalLahir >= today() || age > 60) details.push({ field: 'tanggalLahir', message: 'Periksa kembali tanggal lahir.' });
  const isMinor = age < 18;
  if (isMinor && !body.phoneWali) details.push({ field: 'phoneWali', message: 'Peserta di bawah 18 tahun wajib mencantumkan nomor HP orang tua atau wali.' });
  if (isMinor && !body.persetujuanWali) details.push({ field: 'persetujuanWali', message: 'Peserta di bawah 18 tahun wajib menyatakan persetujuan orang tua atau wali.' });

  const { wajib, opsional } = await settings.get('participant_documents');
  for (const type of wajib) {
    const existing = participant.documents.find((d) => d.type === type);
    if (!uploads[type] && (!existing || existing.status === 'ditolak')) {
      details.push({ field: `dokumen.${type}`, message: existing ? `${DOCUMENT_LABELS[type]} ditolak HRD. Unggah ulang dokumen yang benar.` : `Unggah ${DOCUMENT_LABELS[type]}.` });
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
    };
    if (body.noRekening) data.noRekening = encrypt(body.noRekening);
    await repository.update(participant.id, data, tx);
    for (const [type, file] of Object.entries(savedFiles)) await repository.upsertDocument(participant.id, type, file.id, tx);
    await audit.log(tx, {
      entity: 'participants', entityId: participant.id, action: 'data_diri',
      newValue: { ...Object.fromEntries(PERSONAL_FIELDS.map((f) => [f, data[f] ?? null])), bankName: bank, noRekening: body.noRekening ? maskTail(body.noRekening) : 'tidak diubah', persetujuanWali: isMinor, dokumen: Object.keys(savedFiles) },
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

// Jenis surat untuk peserta yang dikembalikan. Alasan HRD ditulis di surat pelanggaran dan pemberhentian.
const END_LETTERS = { ditarik_instansi: 'pengembalian', pelanggaran: 'pengembalian_pelanggaran', dikeluarkan: 'pemberhentian' };

// Mengakhiri PKL sebelum waktunya (A8): Dikembalikan ke sekolah atau Mengundurkan Diri, alasan wajib.
// Dikembalikan membuat surat (pengembalian atau pemberhentian, sesuai `jenis`) berstatus draft untuk diperiksa HRD.
export async function endParticipation(id, { status, jenis, alasan }, user) {
  await prisma.$transaction(async (tx) => {
    const participant = await getScoped(id, user, tx);
    if (TRANSITIONS[participant.status]?.[status] !== 'hrd') {
      throw new AppError('Peserta yang sudah selesai atau sudah diakhiri tidak bisa diubah lagi.', 409, 'INVALID_TRANSITION');
    }
    const { count } = await repository.updateStatusIf(id, participant.status, { status }, tx);
    if (!count) throw new AppError('Status peserta baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    await audit.log(tx, {
      entity: 'participants', entityId: id, action: 'status', oldValue: { status: participant.status }, newValue: { status, ...(jenis ? { jenis } : {}) }, reason: alasan, userId: user.id,
    });
    if (status === 'dikembalikan') {
      await letters.generate(tx, {
        type: END_LETTERS[jenis], status: 'draft', schoolId: participant.schoolId, participantId: id, createdBy: user.id, jurusan: participant.major?.name ?? null,
        data: { peserta: [{ nama: participant.nama, divisi: participant.division.name, pelanggaran: alasan }], sejak: letters.letterDate(today()) },
      });
    }
  });
  return get(id, user);
}
