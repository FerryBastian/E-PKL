import { letterTemplates } from '../../config/letter-templates.js';
import { AppError } from '../../utils/app-error.js';
import { today } from '../../utils/dates.js';
import { nextCompanySequence } from '../../utils/document-number.js';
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

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const letterDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

const TYPE_CODES = {
  balasan: 'BLS', permohonan: 'PMH', keterangan_pkl: 'KET', pengembalian: 'PGB', pengembalian_pelanggaran: 'PGL', pemberhentian: 'PBH', perpanjangan: 'PPJ',
};

// Nomor surat resmi mengikuti settings.letter_number_format (A17). Jika format memuat {jenis}, urutan dihitung per
// jenis per tahun; jika tidak, semua jenis memakai satu urutan bersama supaya nomor tidak bentrok antarjenis.
export async function nextLetterNumber(tx, type, date = today()) {
  const year = Number(date.slice(0, 4));
  const format = await settings.get('letter_number_format', tx);
  const number = await nextCompanySequence(tx, format.includes('{jenis}') ? `SURAT-${type}` : 'SURAT', year);
  const { namaSingkat } = await companies.letterProfile(tx);
  return format
    .replaceAll('{nomor}', String(number).padStart(3, '0'))
    .replaceAll('{perusahaan}', namaSingkat)
    .replaceAll('{jenis}', TYPE_CODES[type])
    .replaceAll('{bulan_romawi}', ROMAN[Number(date.slice(5, 7)) - 1])
    .replaceAll('{tahun}', String(year));
}

// Tujuan surat mengikuti template klien: "Kepala Sekolah" untuk sekolah, "Kaprodi <jurusan>" untuk kampus.
export function kepadaFor(school, jurusan = null) {
  if (!school) return null;
  const campus = ['universitas', 'politeknik'].includes(school.type);
  return [campus ? (jurusan ? `Kaprodi ${jurusan}` : 'Ketua Program Studi') : 'Kepala Sekolah', school.name];
}

// Membuat surat (nomor, PDF, file, baris letters) di dalam transaksi pemanggil dari template di config/letter-templates.js.
// `data` berisi isian khusus jenis surat; nama perusahaan, instansi, dan penanda tangan diisi di sini. Status awal
// `disetujui` karena surat otomatis tidak melewati pemeriksaan manual; pemanggil menandai `terkirim` setelah email masuk antrean.
export async function generate(tx, {
  type, data = {}, jurusan = null, schoolId = null, participantId = null, applicationId = null, createdBy = null, status = 'disetujui',
}) {
  const template = letterTemplates[type];
  if (!template) throw new Error(`No letter template for type ${type}`);
  const date = today();
  const nomor = await nextLetterNumber(tx, type, date);
  const company = await companies.letterProfile(tx);
  const school = schoolId ? await tx.school.findUnique({ where: { id: schoolId }, select: { name: true, type: true } }) : null;
  const values = { perusahaan: company.name, instansi: school?.name, penandaTangan: company.signerName, jabatan: company.signerTitle, ...data };
  const pdf = await renderLetterPdf({
    company, nomor, tanggal: letterDate(date), perihal: template.perihal, title: template.title ?? null,
    kepada: template.kepada === false ? null : kepadaFor(school, jurusan), paragraphs: template.body(values),
  });
  const safeName = nomor.replace(/[^\w.-]+/g, '-');
  const file = await files.storeGenerated({ buffer: pdf, originalName: `Surat-${type}-${safeName}.pdf`, mime: 'application/pdf', ext: 'pdf', category: 'surat', uploadedBy: createdBy }, tx);
  return repository.create({
    type, nomor, tanggal: date, templateId: null, schoolId, participantId, applicationId, fileId: file.id, status, createdBy,
    approvedBy: status === 'disetujui' ? createdBy : null,
  }, tx);
}

export async function recordDeliveries(tx, letterId, outboxRows) {
  for (const row of outboxRows.filter(Boolean)) await repository.addDelivery({ letterId, channel: 'email', recipient: row.recipient, outboxId: row.id }, tx);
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
  return { items: await Promise.all(items.map(withDeliveryStatus)), meta: { ...pageMeta(query, total), statusCounts: counts, typeCounts } };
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
const placement = (p) => [p.division.name, p.workshop?.name].filter(Boolean).join(', ');

// Surat yang dibuat HRD dari halaman Surat atau detail peserta; mulai sebagai draft dan harus disetujui sebelum dikirim.
export async function generateManual(body, user) {
  const letter = await prisma.$transaction(async (tx) => {
    if (body.type === 'permohonan') {
      const school = await schools.findActiveById(body.schoolId, tx);
      const quota = await requests.findById(body.requestId, tx);
      if (!school) throw new AppError('Sekolah tidak ditemukan.', 404, 'NOT_FOUND');
      if (!quota || !['disetujui', 'dibuka'].includes(quota.status)) throw new AppError('Pilih kuota yang sudah disetujui atau dibuka.', 409, 'INVALID_STATE');
      return generate(tx, {
        type: 'permohonan', status: 'draft', schoolId: school.id, createdBy: user.id,
        data: {
          batas: quota.batasPendaftaran ? letterDate(quota.batasPendaftaran) : 'batas yang diumumkan di portal',
          mulai: letterDate(quota.periodeMulai), selesai: letterDate(quota.periodeSelesai),
          kebutuhan: [{ divisi: placement(quota), jumlah: `${quota.jumlah} orang`, jurusan: quota.majors.map((m) => m.name).join(', ') }],
        },
      });
    }
    const participant = await participants.findById(body.participantId, tx);
    if (!participant) throw new AppError('Peserta tidak ditemukan.', 404, 'NOT_FOUND');
    if (!['aktif', 'selesai'].includes(participant.status)) throw new AppError('Surat keterangan hanya untuk peserta berstatus Aktif atau Selesai.', 409, 'INVALID_STATE');
    // Penilaian yang sudah diverifikasi HRD mengisi kompetensi yang dipelajari dan predikat umum.
    const evaluation = await tx.participantEvaluation.findUnique({ where: { participantId: participant.id }, select: { status: true, aspek: true, nilaiAkhir: true } });
    const verified = evaluation?.status === 'siap_diunduh';
    return generate(tx, {
      type: 'keterangan_pkl', status: 'draft', schoolId: participant.schoolId, participantId: participant.id, createdBy: user.id,
      data: {
        nama: participant.nama, divisi: placement(participant), mulai: letterDate(participant.tanggalMasuk), selesai: letterDate(participant.tanggalSelesai),
        kompetensi: verified ? evaluation.aspek.map((a) => a.nama) : [],
        predikat: verified ? predicateOf(evaluation.nilaiAkhir, await settings.get('evaluation_predicates', tx)) : null,
      },
    });
  });
  return get(letter.id);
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

// Penerima per jenis surat: sekolah untuk permohonan; peserta dan sekolah untuk surat tentang peserta.
async function recipientsFor(letter, tx) {
  const list = [];
  const school = letter.schoolId ? await schools.findActiveById(letter.schoolId, tx) : null;
  if (letter.participantId) {
    const participant = await participants.findById(letter.participantId, tx);
    if (participant.email) list.push({ email: participant.email, name: participant.nama });
    // Peserta hasil impor tidak punya pengajuan; kontaknya hanya dari data sekolah.
    const contact = school?.contactEmail ?? (participant.applicationStudentId ? await repository.applicationContact(participant.applicationStudentId, tx) : null);
    if (contact) list.push({ email: contact, name: school?.contactName ?? school?.name ?? 'Bapak/Ibu' });
  } else if (school?.contactEmail) {
    list.push({ email: school.contactEmail, name: school.contactName ?? school.name });
  }
  if (!list.length) throw new AppError('Sekolah belum punya email kontak. Isi email kontak di data sekolah lalu kirim ulang.', 409, 'NO_RECIPIENT');
  return [...new Map(list.map((r) => [r.email.toLowerCase(), r])).values()];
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
  const outbox = [];
  for (const r of recipients) {
    outbox.push(await notifications.enqueue(tx, {
      recipient: r.email, template: 'surat-umum', data: { name: r.name, perihal: PERIHAL[letter.type], nomor: letter.nomor },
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
