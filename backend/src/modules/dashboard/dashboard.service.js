import { addDays, daysBetween, today } from '../../utils/dates.js';
import * as participants from '../participants/participants.repository.js';
import * as settings from '../references/settings.service.js';
import * as mou from '../schools/mou.service.js';
import * as repository from './dashboard.repository.js';
import * as attendance from '../attendance/attendance.service.js';
import * as evaluations from '../evaluations/evaluations.service.js';

const REQUEST_STATUSES = ['draft', 'diajukan', 'perlu_revisi', 'disetujui', 'ditolak', 'dibuka', 'terpenuhi'];
const APPLICANT_STATUSES = ['pengajuan_masuk', 'interview', 'diterima', 'ditolak'];
const PARTICIPANT_STATUSES = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan'];
const ENDING_DAYS = 30;
const LIST_SIZE = 10;

const UNIT_FIELDS = () => ({ aktif: 0, siapMulai: 0, selesai: 0, akanSelesai: 0, kursiSisa: 0, pelamar: 0 });
const UNIT_KEY = { aktif: 'aktif', siap_mulai: 'siapMulai', selesai: 'selesai' };

// Tabel per divisi dan workshop: satu baris divisi (jumlah dari workshopnya) dan baris workshop di bawahnya. Peserta tanpa
// workshop jadi baris "Tanpa workshop". Divisi dan workshop yang semua angkanya nol tidak dikirim, dan divisi diurutkan dari
// peserta aktif terbanyak lalu nama.
function buildUnitRows({ divisions, byStatus, ending, openRequests, filledPerRequest, applicants }) {
  const cells = new Map();
  const cell = (divisionId, workshopId) => {
    const key = `${divisionId}:${workshopId ?? ''}`;
    if (!cells.has(key)) cells.set(key, UNIT_FIELDS());
    return cells.get(key);
  };
  for (const r of byStatus) cell(r.divisionId, r.workshopId)[UNIT_KEY[r.status]] += r.total;
  for (const r of ending) cell(r.divisionId, r.workshopId).akanSelesai += r.total;
  for (const r of openRequests) cell(r.divisionId, r.workshopId).kursiSisa += Math.max(0, r.jumlah - (filledPerRequest.get(r.id) ?? 0));
  for (const r of applicants) cell(r.divisionId, r.workshopId).pelamar += 1;
  const nonZero = (w) => Object.keys(UNIT_FIELDS()).some((k) => w[k] > 0);
  const sum = (list) => list.reduce((acc, w) => { for (const k of Object.keys(acc)) acc[k] += w[k]; return acc; }, UNIT_FIELDS());
  return divisions
    .map((dv) => {
      const workshops = [...dv.workshops.map((w) => ({ id: w.id, name: w.name })), { id: null, name: 'Tanpa workshop' }]
        .map((w) => ({ ...w, ...(cells.get(`${dv.id}:${w.id ?? ''}`) ?? UNIT_FIELDS()) }))
        .filter(nonZero);
      return { id: dv.id, name: dv.name, ...sum(workshops), workshops };
    })
    .filter((dv) => dv.workshops.length)
    .sort((a, b) => b.aktif - a.aktif || a.name.localeCompare(b.name, 'id'));
}

// Ringkasan monitoring HRD (instruksi Fase 8). Semua angka dihitung langsung dari data, tanpa cache.
export async function summary() {
  const date = today();
  const { wajib } = await settings.get('participant_documents');
  const mouDays = Math.max(...await settings.get('mou_reminder_days'));
  const [open, filled, kebutuhan, pelamar, peserta, ending, dokumen, mouRows, notifikasi, tanpaMou, divisions, unitStatus, unitEnding, unitRequests, unitApplicants] = await Promise.all([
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
    repository.divisionsWithWorkshops(),
    repository.participantsByUnit(['aktif', 'siap_mulai', 'selesai']),
    repository.endingByUnit(date, addDays(date, ENDING_DAYS)),
    repository.findAllOpenRequestUnits(),
    repository.applicantsInProcessByUnit(),
  ]);
  const filledPerRequest = await participants.countByRequests(open.rows.map((r) => r.id));
  const filledOpenRequests = await participants.countByRequests(unitRequests.map((r) => r.id));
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
    absensi: await attendance.monitoringSummary({ role: 'hrd' }),
    perDivisi: buildUnitRows({ divisions, byStatus: unitStatus, ending: unitEnding, openRequests: unitRequests, filledPerRequest: filledOpenRequests, applicants: unitApplicants }),
  };
}
