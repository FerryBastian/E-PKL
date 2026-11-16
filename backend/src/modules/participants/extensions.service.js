import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { addDays, fromDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { inUnit, unitPicsWhere, unitWhere } from '../../utils/unit-scope.js';
import * as audit from '../audit/audit.service.js';
import * as letters from '../letters/letters.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as extensions from './extensions.repository.js';
import * as repository from './participants.repository.js';

// Perpanjangan (workflow bagian 11): persetujuan Divisi peserta lalu HRD. Pengajuan oleh akun Divisi
// langsung tercatat sebagai persetujuan divisi tersebut.
export const TRANSITIONS = { diajukan: ['disetujui_divisi', 'ditolak'], disetujui_divisi: ['disetujui', 'ditolak'], disetujui: [], ditolak: [] };
const ELIGIBLE = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'];

const invalid = (field, message) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', [{ field, message }]);
async function getScoped(id, user, db = prisma) {
  const row = await extensions.findById(id, db);
  if (!row || (user.role === 'divisi' && !inUnit(user, row.participant.divisionId, row.participant.workshopId))) throw new AppError('Pengajuan perpanjangan tidak ditemukan.', 404, 'NOT_FOUND');
  return row;
}

export async function list(query, user) {
  const where = {};
  if (user.role === 'divisi') where.participant = unitWhere(user);
  if (query.status) where.status = query.status;
  if (query.participantId) where.participantId = query.participantId;
  const [items, total] = await extensions.findMany(where, toPrismaPage(query));
  return { items, meta: pageMeta(query, total) };
}

const longDate = (value) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

export async function create({ participantId, alasan, tanggalSelesaiBaru }, user) {
  const participant = await repository.findById(participantId);
  if (!participant || (user.role === 'divisi' && !inUnit(user, participant.divisionId, participant.workshopId))) throw new AppError('Peserta tidak ditemukan.', 404, 'NOT_FOUND');
  if (!ELIGIBLE.includes(participant.status)) throw new AppError('Perpanjangan hanya untuk peserta yang belum selesai.', 409, 'INVALID_STATE');
  if (participant.tanggalSelesai < today()) throw new AppError('Perpanjangan harus diajukan sebelum tanggal selesai PKL.', 409, 'INVALID_STATE');
  if (tanggalSelesaiBaru <= participant.tanggalSelesai) throw invalid('tanggalSelesaiBaru', 'Tanggal selesai baru harus setelah tanggal selesai sekarang.');
  const pending = await extensions.countPending(participantId);
  if (pending) throw new AppError('Masih ada pengajuan perpanjangan yang belum selesai untuk peserta ini.', 409, 'INVALID_STATE');

  const byDivisi = user.role === 'divisi';
  const id = await prisma.$transaction(async (tx) => {
    const row = await extensions.create({
      participantId, alasan, tanggalSelesaiLama: fromDateString(participant.tanggalSelesai), tanggalSelesaiBaru: fromDateString(tanggalSelesaiBaru),
      status: byDivisi ? 'disetujui_divisi' : 'diajukan', createdBy: user.id,
      ...(byDivisi ? { divisiApprovedBy: user.id, divisiApprovedAt: new Date() } : {}),
    }, tx);
    await audit.log(tx, { entity: 'extension_requests', entityId: row.id, action: 'create', newValue: { participantId, tanggalSelesaiBaru }, reason: alasan, userId: user.id });
    // Divisi yang diberi tahu: PIC kuota peserta; bila tidak ada (peserta hasil impor, atau PIC sudah nonaktif), akun
    // Divisi aktif yang mengurus penempatan peserta (PIC workshop itu dan PIC tingkat divisi).
    if (!byDivisi) {
      const pic = (await getScoped(row.id, user, tx)).participant.request?.pic;
      const recipients = pic?.isActive ? [pic] : await tx.user.findMany({
        where: unitPicsWhere(participant.divisionId, participant.workshopId), select: { name: true, email: true },
      });
      for (const r of recipients) {
        await notifications.enqueue(tx, {
          recipient: r.email, template: 'perpanjangan-menunggu',
          data: {
            name: r.name, nama: participant.nama, kodePeserta: participant.kodePeserta, alasan, url: `${env.appBaseUrl}/perpanjangan`,
            selesaiLama: longDate(participant.tanggalSelesai), selesaiBaru: longDate(tanggalSelesaiBaru),
          },
          relatedType: 'extension_request', relatedId: row.id, createdBy: user.id,
        });
      }
    }
    return row.id;
  });
  return getScoped(id, user);
}

// Persetujuan akhir membuat surat perpanjangan untuk instansi. Bila sekolah belum punya email kontak, persetujuan tetap
// jalan dan suratnya tertahan berstatus Disetujui di menu Surat (`suratTertunda`), untuk dikirim HRD setelah email diisi.
export async function approve(id, user) {
  let suratTertunda = false;
  await prisma.$transaction(async (tx) => {
    const ext = await getScoped(id, user, tx);
    const isDivisi = user.role === 'divisi';
    const to = isDivisi ? 'disetujui_divisi' : 'disetujui';
    if (!isDivisi && ext.status === 'diajukan') throw new AppError('Perpanjangan menunggu persetujuan Divisi lebih dulu.', 409, 'INVALID_TRANSITION');
    if (!TRANSITIONS[ext.status].includes(to)) throw new AppError('Pengajuan perpanjangan ini sudah diproses.', 409, 'INVALID_TRANSITION');
    // Peserta bisa berhenti saat pengajuannya masih menunggu; pengajuan seperti itu hanya bisa ditolak.
    if (!ELIGIBLE.includes((await repository.findById(ext.participantId, tx)).status)) {
      throw new AppError('Peserta sudah selesai atau sudah diakhiri. Tolak pengajuan ini.', 409, 'INVALID_STATE');
    }
    const stamp = isDivisi ? { divisiApprovedBy: user.id, divisiApprovedAt: new Date() } : { hrdApprovedBy: user.id, hrdApprovedAt: new Date() };
    const { count } = await extensions.updateIfStatus(id, ext.status, { status: to, ...stamp }, tx);
    if (!count) throw new AppError('Status perpanjangan baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    await audit.log(tx, { entity: 'extension_requests', entityId: id, action: 'approve', oldValue: { status: ext.status }, newValue: { status: to }, userId: user.id });
    if (to !== 'disetujui') return;

    // Persetujuan akhir: tanggal selesai diperbarui (tercatat dengan alasan) lalu surat perpanjangan dikirim.
    await repository.update(ext.participantId, { tanggalSelesai: ext.tanggalSelesaiBaru }, tx);
    await audit.log(tx, {
      entity: 'participants', entityId: ext.participantId, action: 'update_penempatan',
      oldValue: { tanggalSelesai: ext.tanggalSelesaiLama }, newValue: { tanggalSelesai: ext.tanggalSelesaiBaru }, reason: `Perpanjangan disetujui: ${ext.alasan}`, userId: user.id,
    });
    const participant = await repository.findById(ext.participantId, tx);
    // Periode di surat adalah masa tambahannya: sehari setelah tanggal selesai lama sampai tanggal selesai baru.
    const letter = await letters.generate(tx, {
      type: 'perpanjangan', schoolId: participant.schoolId, participantId: participant.id, createdBy: user.id, jurusan: participant.major?.name ?? null,
      data: {
        peserta: [{ nama: participant.nama, divisi: participant.division.name }],
        mulai: letters.letterDate(addDays(ext.tanggalSelesaiLama, 1)), selesai: letters.letterDate(ext.tanggalSelesaiBaru),
      },
    });
    await extensions.update(id, { letterId: letter.id }, tx);
    if (await letters.hasSchoolContact(tx, letter)) await letters.sendInTx(tx, letter, user.id);
    else suratTertunda = true;
  });
  return { ...await getScoped(id, user), suratTertunda };
}

export async function reject(id, alasan, user) {
  await prisma.$transaction(async (tx) => {
    const ext = await getScoped(id, user, tx);
    if (!TRANSITIONS[ext.status].includes('ditolak')) throw new AppError('Pengajuan perpanjangan ini sudah diproses.', 409, 'INVALID_TRANSITION');
    // Setelah disetujui Divisi, keputusan ada di HRD; Divisi tidak bisa menolaknya lagi (audit keamanan 2026-11-13).
    if (user.role === 'divisi' && ext.status !== 'diajukan') throw new AppError('Pengajuan ini sudah menunggu keputusan HRD.', 409, 'INVALID_TRANSITION');
    await extensions.update(id, { status: 'ditolak', rejectedBy: user.id, rejectReason: alasan }, tx);
    await audit.log(tx, { entity: 'extension_requests', entityId: id, action: 'reject', oldValue: { status: ext.status }, newValue: { status: 'ditolak' }, reason: alasan, userId: user.id });
  });
  return getScoped(id, user);
}
