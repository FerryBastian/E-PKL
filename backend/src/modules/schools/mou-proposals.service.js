import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { statusCounts } from '../../utils/status-counts.js';
import * as audit from '../audit/audit.service.js';
import * as mouService from './mou.service.js';
import * as repository from './mou-proposals.repository.js';
import * as schools from './schools.repository.js';

// Alur "Proposal Baru" di dokumen workflow bagian 12. Kunci: status asal, nilai: status tujuan yang sah.
export const TRANSITIONS = {
  draft: ['review_internal'],
  review_internal: ['dikirim', 'draft'],
  dikirim: ['direspons'],
  direspons: ['pembahasan', 'final'],
  pembahasan: ['final'],
  final: ['ditandatangani'],
  ditandatangani: [],
};
// Catatan wajib saat proposal dikembalikan ke draft dan saat mencatat respons sekolah.
const NOTE_REQUIRED = { 'review_internal>draft': 'Tulis alasan proposal dikembalikan.', 'dikirim>direspons': 'Tulis isi respons sekolah.' };
const EDITABLE = ['draft', 'pembahasan'];
const LABELS = {
  draft: 'Draft', review_internal: 'Review Internal', dikirim: 'Dikirim', direspons: 'Direspons',
  pembahasan: 'Pembahasan', final: 'Final', ditandatangani: 'Ditandatangani',
};

const invalid = (field, message) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', [{ field, message }]);

async function getOr404(id, db) {
  const proposal = await repository.findById(id, db);
  if (!proposal) throw new AppError('Proposal MOU tidak ditemukan.', 404, 'NOT_FOUND');
  return proposal;
}

export async function list(query) {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.schoolId) where.schoolId = query.schoolId;
  if (query.search) {
    where.OR = [{ judul: { contains: query.search, mode: 'insensitive' } }, { school: { name: { contains: query.search, mode: 'insensitive' } } }];
  }
  const [[items, total], counts] = await Promise.all([repository.findMany(where, toPrismaPage(query)), statusCounts(prisma.mouProposal, where)]);
  return { items, meta: { ...pageMeta(query, total), statusCounts: counts } };
}

export const get = (id) => getOr404(id);

export async function create(body, actor) {
  if (!await schools.findActiveById(body.schoolId)) throw invalid('schoolId', 'Sekolah tidak ditemukan.');
  if (body.fileId) await mouService.assertMouFile(body.fileId, actor, { category: 'proposal_mou' });
  const id = await prisma.$transaction(async (tx) => {
    const proposal = await repository.create({ ...body, status: 'draft', createdBy: actor.id }, tx);
    await repository.addLog({ proposalId: proposal.id, event: 'dibuat', toStatus: 'draft', catatan: body.catatan ?? null, actorId: actor.id }, tx);
    // Riwayat proposal untuk HRD; audit log mencatat yang sama supaya semua perubahan data ada di satu tempat (2026-11-19).
    await audit.log(tx, { entity: 'mou_proposals', entityId: proposal.id, action: 'create', newValue: { judul: proposal.judul, schoolId: proposal.schoolId, status: 'draft' }, userId: actor.id });
    return proposal.id;
  });
  return getOr404(id);
}

export async function update(id, body, actor) {
  const current = await getOr404(id);
  if (!EDITABLE.includes(current.status)) {
    throw new AppError('Proposal hanya bisa diubah saat berstatus Draft atau Pembahasan.', 409, 'INVALID_STATE');
  }
  if (body.fileId) await mouService.assertMouFile(body.fileId, actor, { category: 'proposal_mou', keep: current.fileId });
  // Riwayat hanya mencatat isian yang benar-benar berubah, dengan nama yang dipahami pengguna.
  const fieldNames = { judul: 'judul', fileId: 'file proposal', catatan: 'catatan' };
  const changed = Object.keys(body).filter((key) => (body[key] ?? null) !== (current[key] ?? null));
  if (!changed.length) return current;
  await prisma.$transaction(async (tx) => {
    await repository.update(id, body, tx);
    await repository.addLog({
      proposalId: id, event: 'diubah', catatan: `Yang diubah: ${changed.map((key) => fieldNames[key]).join(', ')}.`, actorId: actor.id,
    }, tx);
    await audit.log(tx, {
      entity: 'mou_proposals', entityId: id, action: 'update',
      oldValue: Object.fromEntries(changed.map((key) => [key, current[key] ?? null])), newValue: Object.fromEntries(changed.map((key) => [key, body[key] ?? null])), userId: actor.id,
    });
  });
  return getOr404(id);
}

export async function addNote(id, catatan, actor) {
  await getOr404(id);
  await repository.addLog({ proposalId: id, event: 'catatan', catatan, actorId: actor.id }, prisma);
  return getOr404(id);
}

export async function transition(id, body, actor) {
  await prisma.$transaction(async (tx) => {
    const current = await getOr404(id, tx);
    const { to } = body;
    if (!TRANSITIONS[current.status].includes(to)) {
      throw new AppError(`Proposal berstatus ${LABELS[current.status]} tidak bisa dipindah ke ${LABELS[to]}.`, 409, 'INVALID_TRANSITION');
    }
    const noteMessage = NOTE_REQUIRED[`${current.status}>${to}`];
    if (noteMessage && !body.catatan) throw invalid('catatan', noteMessage);
    if (to === 'review_internal' && !current.fileId) throw invalid('fileId', 'Unggah file proposal sebelum diajukan ke review internal.');

    const data = { status: to };
    if (to === 'ditandatangani') {
      // Langkah "Upload MOU Final": MOU hasil proposal masuk sebagai draft untuk divalidasi HRD.
      if (!body.mou?.fileId) throw invalid('mou.fileId', 'Unggah file MOU yang sudah ditandatangani.');
      const mou = await mouService.create(current.schoolId, body.mou, actor, tx);
      data.mouId = mou.id;
    }
    const { count } = await repository.updateIfStatus(id, current.status, data, tx);
    if (count === 0) throw new AppError('Status proposal baru saja diubah orang lain. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    await repository.addLog({
      proposalId: id, event: 'status', fromStatus: current.status, toStatus: to, catatan: body.catatan ?? null, actorId: actor.id,
    }, tx);
    await audit.log(tx, {
      entity: 'mou_proposals', entityId: id, action: 'status', oldValue: { status: current.status }, newValue: { status: to }, reason: body.catatan ?? null, userId: actor.id,
    });
  });
  return getOr404(id);
}
