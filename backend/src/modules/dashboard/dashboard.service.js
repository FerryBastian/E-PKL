import { addDays, daysBetween, today } from '../../utils/dates.js';
import * as participants from '../participants/participants.repository.js';
import * as settings from '../references/settings.service.js';
import * as mou from '../schools/mou.service.js';
import * as repository from './dashboard.repository.js';
import * as evaluations from '../evaluations/evaluations.service.js';

const REQUEST_STATUSES = ['draft', 'diajukan', 'perlu_revisi', 'disetujui', 'ditolak', 'dibuka', 'terpenuhi'];
const APPLICANT_STATUSES = ['pengajuan_masuk', 'interview', 'diterima', 'ditolak'];
const PARTICIPANT_STATUSES = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan'];
const ENDING_DAYS = 30;
const LIST_SIZE = 10;

// Ringkasan monitoring HRD (instruksi Fase 8). Semua angka dihitung langsung dari data, tanpa cache.
export async function summary() {
  const date = today();
  const { wajib } = await settings.get('participant_documents');
  const mouDays = Math.max(...await settings.get('mou_reminder_days'));
  const [open, filled, kebutuhan, pelamar, peserta, ending, dokumen, mouRows, notifikasi, tanpaMou] = await Promise.all([
    repository.findOpenRequests(LIST_SIZE),
    repository.countFilledOpen(),
    repository.requestsByStatus(REQUEST_STATUSES),
    repository.applicantsByStatus(APPLICANT_STATUSES),
    repository.participantsByStatus(PARTICIPANT_STATUSES),
    repository.findEndingBetween(date, addDays(date, ENDING_DAYS), LIST_SIZE),
    repository.documentCompleteness(wajib),
    mou.expiring(mouDays),
    repository.notificationSummary(5),
    mou.schoolsWithoutMou(date),
  ]);
  const filledPerRequest = await participants.countByRequests(open.rows.map((r) => r.id));
  // Penilaian tertunda dan sertifikat (workflow bagian F): jumlah per status dari daftar penilaian.
  const penilaian = (await evaluations.list({ page: 1, limit: 1, sort: 'tanggalSelesai' }, { role: 'hrd' })).meta.statusCounts;
  return {
    tanggal: date,
    kuota: { pengajuan: open.total, jumlah: open.jumlah, terisi: filled, sisa: Math.max(0, open.jumlah - filled), items: open.rows.map((r) => ({ ...r, terisi: filledPerRequest.get(r.id) ?? 0 })) },
    kebutuhan,
    pelamar,
    peserta,
    akanSelesai: { hari: ENDING_DAYS, total: ending.total, items: ending.rows.map((p) => ({ ...p, sisaHari: daysBetween(date, p.tanggalSelesai) })) },
    dokumen,
    mou: {
      hari: mouDays, total: mouRows.length,
      items: mouRows.slice(0, LIST_SIZE).map((m) => ({ id: m.id, nomor: m.nomor, school: m.school, tanggalBerakhir: m.tanggalBerakhir, sisaHari: m.sisaHari })),
    },
    // Instansi dengan peserta berjalan tanpa MOU aktif (keputusan klien 2026-11-11).
    tanpaMou: { total: tanpaMou.length, items: tanpaMou.slice(0, LIST_SIZE) },
    notifikasi: { gagal: notifikasi.gagal, tertunda: notifikasi.tertunda, items: notifikasi.rows },
    penilaian,
  };
}
