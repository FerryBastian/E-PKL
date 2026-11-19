import { letterTemplates } from '../../config/letter-templates.js';
import { AppError } from '../../utils/app-error.js';
import { today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { predicateOf } from '../../utils/predicate.js';
import { statusCounts } from '../../utils/status-counts.js';
import { prisma } from '../../config/prisma.js';
import * as audit from '../audit/audit.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as participants from '../participants/participants.repository.js';
import * as requests from '../requests/requests.repository.js';
import * as schools from '../schools/schools.repository.js';
import * as files from '../files/files.service.js';
import * as settings from '../references/settings.service.js';
import { renderLetterPdf } from './letters.pdf.js';
import * as companies from '../companies/companies.service.js';
import * as repository from './letters.repository.js';

export const letterDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

// Nomor surat resmi mengikuti format perusahaan per jenis surat (Pengaturan, Identitas); lihat companies.nextOfficialNumber.
export const nextLetterNumber = (tx, type, date = today()) => companies.nextOfficialNumber(tx, type, date);

// Tujuan surat mengikuti template klien: "Kepala Sekolah" untuk sekolah, "Kaprodi <jurusan>" untuk kampus.
export function kepadaFor(school, jurusan = null) {
  if (!school) return null;
  const campus = ['universitas', 'politeknik'].includes(school.type);
  return [campus ? (jurusan ? `Kaprodi ${jurusan}` : 'Ketua Program Studi') : 'Kepala Sekolah', school.name];
}

// PDF surat dari template di config/letter-templates.js, disimpan sebagai file. `data` berisi isian khusus jenis surat;
// nama perusahaan, instansi, dan penanda tangan diisi di sini. Dipakai saat surat dibuat dan saat draft dicetak ulang.
async function renderFile(tx, { type, data = {}, jurusan = null, schoolId = null, nomor, date, createdBy = null }) {
  const template = letterTemplates[type];
  const company = await companies.letterProfile(tx);
  const school = schoolId ? await tx.school.findUnique({ where: { id: schoolId }, select: { name: true, type: true } }) : null;
  const values = { perusahaan: company.name, instansi: school?.name, penandaTangan: company.signerName, jabatan: company.signerTitle, ...data };
  const pdf = await renderLetterPdf({
    company, nomor, tanggal: letterDate(date), perihal: template.perihal, showNumber: template.nomor !== false,
    kepada: template.kepada === false ? null : kepadaFor(school, jurusan), paragraphs: template.body(values),
  });
  const safeName = nomor.replace(/[^\w.-]+/g, '-');
  return files.storeGenerated({ buffer: pdf, originalName: `Surat-${type}-${safeName}.pdf`, mime: 'application/pdf', ext: 'pdf', category: 'surat', uploadedBy: createdBy }, tx);
}

// Membuat surat (nomor, PDF, file, baris letters) di dalam transaksi pemanggil. Status awal `disetujui` karena surat
// otomatis tidak melewati pemeriksaan manual; pemanggil menandai `terkirim` setelah email masuk antrean.
export async function generate(tx, {
  type, data = {}, jurusan = null, schoolId = null, participantId = null, applicationId = null, requestId = null, requestIds = [], createdBy = null, status = 'disetujui',
}) {
  if (!letterTemplates[type]) throw new Error(`No letter template for type ${type}`);
  const date = today();
  const nomor = await nextLetterNumber(tx, type, date);
  const file = await renderFile(tx, { type, data, jurusan, schoolId, nomor, date, createdBy });
  return repository.create({
    type, nomor, tanggal: date, templateId: null, schoolId, participantId, applicationId, requestId, requestIds, fileId: file.id, status, createdBy,
    approvedBy: status === 'disetujui' ? createdBy : null,
  }, tx);
}

// Surat yang semua emailnya ditahan (MESSAGING_PAUSED) tetap Disetujui, bukan Terkirim (audit 2026-11-19): ia tampil di
// tab Belum dikirim dan bisa dikirim lagi setelah pengiriman dinyalakan. Riwayat pengirimannya tetap tercatat.
export async function recordDeliveries(tx, letterId, outboxRows) {
  const rows = outboxRows.filter(Boolean);
  for (const row of rows) await repository.addDelivery({ letterId, channel: 'email', recipient: row.recipient, outboxId: row.id }, tx);
  if (rows.length && rows.every((row) => row.status === 'ditahan')) return;
  await repository.setStatus(letterId, 'terkirim', tx);
}

async function withDeliveryStatus(letter) {
  const rows = new Map((await repository.outboxStatus(letter.deliveries.map((d) => d.outboxId).filter(Boolean))).map((r) => [r.id, r]));
  return {
    ...letter,
    deliveries: letter.deliveries.map((d) => ({ ...d, status: rows.get(d.outboxId)?.status ?? d.status, sentAt: rows.get(d.outboxId)?.sentAt ?? d.sentAt, lastError: rows.get(d.outboxId)?.lastError ?? null })),
  };
}

// Urutan antrean: surat yang masih perlu ditindak di atas, mengikuti urutan status di enum (Draft, Diperiksa, Disetujui,
// Terkirim), lalu yang terbaru. Dikerjakan di database supaya semua yang menunggu ada di halaman pertama.
const pageOf = (query) => (query.sort === 'antrean'
  ? { ...toPrismaPage(query), orderBy: [{ status: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }] }
  : toPrismaPage(query));

// Untuk daftar Surat (2026-11-18, workflow bagian 12: setiap surat punya pembuat, penyetuju, dan riwayat pengiriman):
// nama pembuat dan penyetuju, serta penerima untuk surat yang belum terkirim supaya HRD tahu surat itu akan ke mana.
async function forRegister(letters) {
  const ids = [...new Set(letters.flatMap((l) => [l.createdBy, l.approvedBy]).filter(Boolean))];
  const names = new Map((ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }) : []).map((u) => [u.id, u]));
  return Promise.all(letters.map(async (letter) => ({
    ...await withDeliveryStatus(letter),
    pembuat: names.get(letter.createdBy) ?? null,
    penyetuju: names.get(letter.approvedBy) ?? null,
    penerima: letter.status === 'terkirim' ? null : (await collectRecipients(letter)).map((r) => r.email),
  })));
}

export async function list(query) {
  const where = {};
  if (query.type) where.type = query.type;
  if (query.status) where.status = query.status;
  if (query.participantId) where.participantId = query.participantId;
  if (query.search) {
    where.OR = [
      { nomor: { contains: query.search, mode: 'insensitive' } },
      { participant: { nama: { contains: query.search, mode: 'insensitive' } } },
      { school: { name: { contains: query.search, mode: 'insensitive' } } },
    ];
  }
  const otherFilters = { ...where };
  delete otherFilters.type;
  const [[items, total], counts, typeCounts] = await Promise.all([
    repository.findMany(where, pageOf(query)), statusCounts(prisma.letter, where), repository.countByType(otherFilters),
  ]);
  return { items: await forRegister(items), meta: { ...pageMeta(query, total), statusCounts: counts, typeCounts } };
}

export async function get(id) {
  const letter = await repository.findById(id);
  if (!letter) throw new AppError('Surat tidak ditemukan.', 404, 'NOT_FOUND');
  return withDeliveryStatus(letter);
}

export const forParticipant = async (participantId) => Promise.all((await repository.findByParticipant(participantId)).map(withDeliveryStatus));

const PERIHAL = {
  permohonan: 'Permohonan peserta PKL', balasan: 'Surat balasan PKL', pengembalian: 'Pengembalian peserta PKL',
  pengembalian_pelanggaran: 'Pengembalian peserta PKL', pemberhentian: 'Pemberhentian peserta PKL',
  keterangan_pkl: 'Keterangan pelaksanaan PKL', perpanjangan: 'Perpanjangan masa PKL',
};
// Nama surat di tengah kalimat pesan ("kami kirimkan surat balasan PKL"); PERIHAL dipakai di subjek.
const JENIS_SURAT = {
  permohonan: 'surat permohonan peserta PKL', balasan: 'surat balasan PKL', pengembalian: 'surat pengembalian peserta PKL',
  pengembalian_pelanggaran: 'surat pengembalian peserta PKL', pemberhentian: 'surat pemberhentian peserta PKL',
  keterangan_pkl: 'surat keterangan pelaksanaan PKL', perpanjangan: 'surat perpanjangan masa PKL',
};
const placement = (p) => [p.division.name, p.workshop?.name].filter(Boolean).join(', ');

// Isian surat per jenis, dari data saat ini. Dipakai saat surat dibuat dan saat draft dicetak ulang.
// Permohonan bisa untuk beberapa kuota (2026-11-16): satu baris tabel per kuota, dan periode dari mulai paling awal sampai
// selesai paling akhir karena template klien hanya punya satu kalimat periode.
const toDay = (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10));
const permohonanData = (quotas) => ({
  mulai: letterDate(quotas.map((q) => toDay(q.periodeMulai)).sort()[0]),
  selesai: letterDate(quotas.map((q) => toDay(q.periodeSelesai)).sort().at(-1)),
  kebutuhan: quotas.map((quota) => ({ divisi: placement(quota), jumlah: `${quota.jumlah} orang`, jurusan: quota.majors.map((m) => m.name).join(', ') })),
});
// Kuota surat permohonan, urut seperti diminta. Semuanya harus Disetujui atau Dibuka.
async function permohonanQuotas(tx, ids) {
  const quotas = [];
  for (const id of ids) {
    const quota = await requests.findById(id, tx);
    if (!quota) throw new AppError('Kebutuhan PKL tidak ditemukan.', 404, 'NOT_FOUND');
    if (!['disetujui', 'dibuka'].includes(quota.status)) throw new AppError(`Kebutuhan ${quota.nomor} belum disetujui atau sudah ditutup. Pilih kebutuhan yang disetujui atau dibuka.`, 409, 'INVALID_STATE');
    quotas.push(quota);
  }
  return quotas;
}
// Penilaian yang sudah diverifikasi HRD mengisi kompetensi yang dipelajari dan predikat umum.
async function keteranganData(tx, participant) {
  const evaluation = await tx.participantEvaluation.findUnique({ where: { participantId: participant.id }, select: { status: true, aspek: true, nilaiAkhir: true } });
  const verified = evaluation?.status === 'siap_diunduh';
  return {
    nama: participant.nama, divisi: placement(participant), mulai: letterDate(participant.tanggalMasuk), selesai: letterDate(participant.tanggalSelesai),
    kompetensi: verified ? evaluation.aspek.map((a) => a.nama) : [],
    predikat: verified ? predicateOf(evaluation.nilaiAkhir, await settings.get('evaluation_predicates', tx)) : null,
  };
}
// Surat pengembalian dan pemberhentian (Akhiri PKL dan hasil nurturing Dikembalikan). `participant` dari
// participants.findById; `sejak` tanggal PKL diakhiri ("YYYY-MM-DD").
export const endLetterData = (participant, { alasan, kategori, sejak }) => ({
  peserta: [{ nama: participant.nama, divisi: participant.division.name, pelanggaran: alasan }], kategori, sejak: letterDate(sejak),
});
const END_TYPES = ['pengembalian', 'pengembalian_pelanggaran', 'pemberhentian'];

// Surat yang dibuat HRD dari halaman Surat atau detail peserta; mulai sebagai draft dan harus disetujui sebelum dikirim.
export async function generateManual(body, user) {
  const letter = await prisma.$transaction(async (tx) => {
    if (body.type === 'permohonan') {
      const school = await schools.findActiveById(body.schoolId, tx);
      if (!school) throw new AppError('Sekolah tidak ditemukan.', 404, 'NOT_FOUND');
      const ids = body.requestIds ?? (body.requestId ? [body.requestId] : []);
      if (!ids.length) throw new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', [{ field: 'requestIds', message: 'Pilih minimal satu kebutuhan PKL.' }]);
      const quotas = await permohonanQuotas(tx, ids);
      return generate(tx, {
        type: 'permohonan', status: 'draft', schoolId: school.id, requestId: quotas[0].id, requestIds: quotas.map((q) => q.id), createdBy: user.id, data: permohonanData(quotas),
      });
    }
    const participant = await participants.findById(body.participantId, tx);
    if (!participant) throw new AppError('Peserta tidak ditemukan.', 404, 'NOT_FOUND');
    if (!['aktif', 'selesai'].includes(participant.status)) throw new AppError('Surat keterangan hanya untuk peserta berstatus Aktif atau Selesai.', 409, 'INVALID_STATE');
    return generate(tx, {
      type: 'keterangan_pkl', status: 'draft', schoolId: participant.schoolId, participantId: participant.id, createdBy: user.id, data: await keteranganData(tx, participant),
    });
  });
  return get(letter.id);
}

// Isian draft yang dicetak ulang, disusun lagi dari sumbernya: kuota untuk permohonan, data peserta untuk surat lain.
// Alasan, kategori, dan tanggal berhenti surat pengembalian dan pemberhentian diambil dari audit log status peserta.
const unavailable = (message) => new AppError(message, 409, 'REPRINT_UNAVAILABLE');
async function reprintSource(tx, letter) {
  if (letter.type === 'permohonan') {
    const ids = letter.requestIds?.length ? letter.requestIds : [letter.requestId].filter(Boolean);
    const quotas = (await Promise.all(ids.map((id) => requests.findById(id, tx)))).filter(Boolean);
    if (!ids.length || quotas.length !== ids.length) throw unavailable('Kebutuhan PKL di surat permohonan ini tidak tercatat karena suratnya dibuat sebelum ada fitur cetak ulang. Buat surat permohonan baru dari kebutuhan yang benar.');
    return { schoolId: letter.schoolId, data: permohonanData(quotas) };
  }
  const participant = letter.participantId ? await participants.findById(letter.participantId, tx) : null;
  if (!participant) throw unavailable('Peserta surat ini tidak ditemukan.');
  if (letter.type === 'keterangan_pkl') return { schoolId: participant.schoolId, data: await keteranganData(tx, participant) };
  if (END_TYPES.includes(letter.type)) {
    const logs = await tx.auditLog.findMany({
      where: { entity: 'participants', entityId: participant.id, action: 'status' }, orderBy: { createdAt: 'desc' }, select: { newValue: true, reason: true, createdAt: true },
    });
    const ended = logs.find((l) => l.newValue?.status === 'dikembalikan');
    return {
      schoolId: participant.schoolId, jurusan: participant.major?.name ?? null,
      data: endLetterData(participant, { alasan: ended?.reason ?? null, kategori: ended?.newValue?.kategori, sejak: ended ? today(ended.createdAt) : letter.tanggal }),
    };
  }
  throw unavailable('Surat jenis ini tidak bisa dicetak ulang.');
}

// Draft surat dicetak ulang dari data terbaru (2026-11-13). HRD membetulkan data di tempat asalnya (peserta, sekolah, kuota,
// identitas perusahaan), lalu PDF dibuat lagi dengan nomor dan tanggal yang sama; isinya tetap dari template. PDF lama
// dihapus karena draft belum pernah dikirim.
export async function reprint(id, user) {
  const letter = await get(id);
  if (letter.status !== 'draft') throw new AppError('Hanya surat berstatus Draft yang bisa dicetak ulang.', 409, 'INVALID_STATE');
  let release = null;
  await prisma.$transaction(async (tx) => {
    const source = await reprintSource(tx, letter);
    const file = await renderFile(tx, { type: letter.type, nomor: letter.nomor, date: letter.tanggal, createdBy: user.id, ...source });
    const { count } = await tx.letter.updateMany({ where: { id, status: 'draft' }, data: { fileId: file.id, schoolId: source.schoolId, version: { increment: 1 } } });
    if (!count) throw new AppError('Surat ini baru saja disetujui. Muat ulang halaman.', 409, 'INVALID_STATE');
    await audit.log(tx, {
      entity: 'letters', entityId: id, action: 'reprint', oldValue: { fileId: letter.fileId, version: letter.version }, newValue: { fileId: file.id, version: letter.version + 1 }, userId: user.id,
    });
    release = await files.purge(letter.fileId, tx);
  });
  await release?.();
  return get(id);
}

export async function approve(id, user) {
  const letter = await get(id);
  if (letter.status !== 'draft') throw new AppError('Hanya surat berstatus Draft yang bisa disetujui.', 409, 'INVALID_STATE');
  await prisma.$transaction(async (tx) => {
    await repository.update(id, { status: 'disetujui', approvedBy: user.id }, tx);
    await audit.log(tx, { entity: 'letters', entityId: id, action: 'approve', userId: user.id });
  });
  return get(id);
}

// Penerima per jenis surat: sekolah untuk permohonan; peserta dan sekolah untuk surat tentang peserta. Sekolah disapa
// dengan nama sekolahnya, bukan nama kontaknya (permintaan pengguna 2026-11-17).
// Penerima surat: peserta (bila surat tentang satu peserta) dan kontak instansinya. Dipakai saat mengirim dan untuk
// menampilkan penerima di daftar Surat sebelum dikirim (2026-11-18), jadi tidak melempar galat bila kosong.
async function collectRecipients(letter, db = prisma) {
  const list = [];
  const school = letter.schoolId ? await schools.findActiveById(letter.schoolId, db) : null;
  if (letter.participantId) {
    const participant = await db.participant.findUnique({ where: { id: letter.participantId }, select: { nama: true, email: true, applicationStudentId: true } });
    if (participant?.email) list.push({ email: participant.email, name: participant.nama });
    // Peserta hasil impor tidak punya pengajuan; kontaknya hanya dari data sekolah.
    const contact = school?.contactEmail ?? (participant?.applicationStudentId ? await repository.applicationContact(participant.applicationStudentId, db) : null);
    if (contact) list.push({ email: contact, name: school?.name ?? 'Bapak/Ibu' });
  } else if (school?.contactEmail) {
    list.push({ email: school.contactEmail, name: school.name });
  }
  return [...new Map(list.map((r) => [r.email.toLowerCase(), r])).values()];
}

async function recipientsFor(letter, tx) {
  const list = await collectRecipients(letter, tx);
  if (!list.length) throw new AppError('Sekolah belum punya email kontak. Isi email kontak di data sekolah lalu kirim ulang.', 409, 'NO_RECIPIENT');
  return list;
}

// Kontak instansi untuk surat tentang peserta: email kontak sekolah, atau kontak di pengajuannya.
export async function hasSchoolContact(tx, letter) {
  const school = letter.schoolId ? await schools.findActiveById(letter.schoolId, tx) : null;
  if (school?.contactEmail) return true;
  if (!letter.participantId) return false;
  const participant = await participants.findById(letter.participantId, tx);
  return Boolean(participant.applicationStudentId && await repository.applicationContact(participant.applicationStudentId, tx));
}

// Dipakai juga oleh alur otomatis (perpanjangan, pengembalian) di transaksi pemanggil.
export async function sendInTx(tx, letter, userId) {
  const recipients = await recipientsFor(letter, tx);
  // Surat tentang satu peserta menyebut pesertanya di subjek dan isi pesan.
  const peserta = letter.participantId ? await participants.findById(letter.participantId, tx) : null;
  const outbox = [];
  for (const r of recipients) {
    outbox.push(await notifications.enqueue(tx, {
      recipient: r.email,
      template: 'surat-umum',
      data: {
        name: r.name, perihal: PERIHAL[letter.type], jenis: JENIS_SURAT[letter.type] ?? 'surat', nomor: letter.nomor,
        untuk: peserta ? ` untuk ${peserta.nama}` : '', tentang: peserta ? `, untuk ${peserta.nama} (${peserta.kodePeserta})` : '',
      },
      attachments: [letter.fileId], relatedType: 'letter', relatedId: letter.id, createdBy: userId,
    }));
  }
  await recordDeliveries(tx, letter.id, outbox);
}

export async function send(id, user) {
  const letter = await get(id);
  if (letter.status !== 'disetujui') throw new AppError('Surat harus disetujui sebelum dikirim.', 409, 'INVALID_STATE');
  await prisma.$transaction((tx) => sendInTx(tx, letter, user.id));
  return get(id);
}

// Setujui dan kirim beberapa surat sekaligus: Draft disetujui lalu dikirim, yang sudah Disetujui langsung dikirim.
// Setiap surat diproses dengan aturan aksi satuan; yang gagal (mis. sekolah tanpa email kontak) dilaporkan tanpa
// membatalkan yang berhasil. Surat Draft yang gagal dikirim tetap tersimpan sebagai Disetujui.
export async function bulkApproveSend({ ids }, user) {
  const berhasil = [];
  const gagal = [];
  for (const id of ids) {
    try {
      const letter = await get(id);
      if (letter.status === 'draft') await approve(id, user);
      else if (letter.status !== 'disetujui') throw new AppError('Surat sudah terkirim.', 409, 'INVALID_STATE');
      await send(id, user);
      berhasil.push(id);
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      const nomor = await prisma.letter.findUnique({ where: { id }, select: { nomor: true } });
      gagal.push({ id, nomor: nomor?.nomor ?? null, message: error.message });
    }
  }
  return { berhasil, gagal };
}
