import { defaultLetterTemplates } from '../../config/letter-templates.js';
import { AppError } from '../../utils/app-error.js';
import { today } from '../../utils/dates.js';
import { nextSequence } from '../../utils/document-number.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import * as files from '../files/files.service.js';
import * as settings from '../references/settings.service.js';
import { renderLetterPdf } from './letters.pdf.js';
import * as repository from './letters.repository.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const longDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

// Nomor surat resmi mengikuti settings.letter_number_format (A17). Urutan dihitung per jenis surat per tahun.
export async function nextLetterNumber(tx, type, date = today()) {
  const year = Number(date.slice(0, 4));
  const number = await nextSequence(tx, `SURAT-${type}`, year);
  const format = await settings.get('letter_number_format', tx);
  return format
    .replaceAll('{nomor}', String(number).padStart(3, '0'))
    .replaceAll('{jenis}', type.toUpperCase())
    .replaceAll('{bulan_romawi}', ROMAN[Number(date.slice(5, 7)) - 1])
    .replaceAll('{tahun}', String(year));
}

async function templateFor(type, tx) {
  const stored = await repository.findActiveTemplate(type, tx);
  if (stored) return stored;
  if (!defaultLetterTemplates[type]) throw new Error(`No letter template for type ${type}`);
  return { id: null, ...defaultLetterTemplates[type] };
}

function fill(text, values) {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key) => (values[key] === undefined ? match : String(values[key])));
}

// Membuat surat (nomor, PDF, file, baris letters) di dalam transaksi pemanggil. Status awal `disetujui`
// karena surat otomatis tidak melewati pemeriksaan manual; pemanggil menandai `terkirim` setelah email masuk antrean.
export async function generate(tx, { type, values, table, kepada, schoolId = null, participantId = null, applicationId = null, createdBy = null }) {
  const template = await templateFor(type, tx);
  const date = today();
  const nomor = await nextLetterNumber(tx, type, date);
  const company = await settings.get('company_profile', tx);
  const paragraphs = template.body.split(/\n{2,}/).map((p) => (p.trim() === '{{tabel_peserta}}' ? { table } : fill(p.trim(), values)));
  const pdf = await renderLetterPdf({ company, nomor, tanggal: longDate(date), perihal: template.perihal, kepada, paragraphs });
  const safeName = nomor.replace(/[^\w.-]+/g, '-');
  const file = await files.storeGenerated({ buffer: pdf, originalName: `Surat-${type}-${safeName}.pdf`, mime: 'application/pdf', ext: 'pdf', category: 'surat', uploadedBy: createdBy }, tx);
  return repository.create({
    type, nomor, tanggal: date, templateId: template.id, schoolId, participantId, applicationId, fileId: file.id, status: 'disetujui', createdBy,
  }, tx);
}

export async function recordDeliveries(tx, letterId, outboxRows) {
  for (const row of outboxRows) await repository.addDelivery({ letterId, channel: 'email', recipient: row.recipient, outboxId: row.id }, tx);
  await repository.setStatus(letterId, 'terkirim', tx);
}

async function withDeliveryStatus(letter) {
  const rows = new Map((await repository.outboxStatus(letter.deliveries.map((d) => d.outboxId).filter(Boolean))).map((r) => [r.id, r]));
  return {
    ...letter,
    deliveries: letter.deliveries.map((d) => ({ ...d, status: rows.get(d.outboxId)?.status ?? d.status, sentAt: rows.get(d.outboxId)?.sentAt ?? d.sentAt, lastError: rows.get(d.outboxId)?.lastError ?? null })),
  };
}

export async function list(query) {
  const where = {};
  if (query.type) where.type = query.type;
  if (query.search) {
    where.OR = [
      { nomor: { contains: query.search, mode: 'insensitive' } },
      { participant: { nama: { contains: query.search, mode: 'insensitive' } } },
      { school: { name: { contains: query.search, mode: 'insensitive' } } },
    ];
  }
  const [items, total] = await repository.findMany(where, toPrismaPage(query));
  return { items: await Promise.all(items.map(withDeliveryStatus)), meta: pageMeta(query, total) };
}

export async function get(id) {
  const letter = await repository.findById(id);
  if (!letter) throw new AppError('Surat tidak ditemukan.', 404, 'NOT_FOUND');
  return withDeliveryStatus(letter);
}

export const forParticipant = async (participantId) => Promise.all((await repository.findByParticipant(participantId)).map(withDeliveryStatus));
