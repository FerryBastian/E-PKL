import { addDays } from '../../utils/dates.js';
import { scheduleOf } from '../../utils/worktime.js';

// Data aktivitas contoh untuk DBIS_MODE=mock (pengembangan dan demo) sampai API DBIS tersedia. Hasilnya tetap sama untuk
// peserta dan tanggal yang sama (acak berbenih kode peserta), jadi membuka ulang halaman tidak mengubah angka.
// Jadwal kerja mengikuti utils/worktime.js (workflow bagian 10).
// Lost time = worktime yang berkurang: menit terlambat atau pulang lebih awal, atau satu hari penuh untuk sakit, izin,
// kegiatan sekolah/kampus, dan alfa.
const LEAVE_REASONS = {
  izin: ['Urusan keluarga', 'Mengurus dokumen kependudukan', 'Keperluan mendesak di rumah'],
  sakit: ['Demam, surat dokter terlampir', 'Sakit perut, surat dokter terlampir', 'Flu dan batuk, surat dokter terlampir'],
  kegiatan_sekolah: ['Ujian tengah semester, surat sekolah terlampir', 'Kegiatan wajib kampus, surat resmi terlampir'],
};
const SCORE_ASPECTS = ['Kedisiplinan', 'Keterampilan teknis', 'Kerja sama', 'Inisiatif', 'Keselamatan kerja (K3)'];

function seeded(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

function day(kode, date) {
  const shift = scheduleOf(date);
  const rand = seeded(`${kode}:${date}`);
  const r = rand();
  const base = { tanggal: date, worktimeMenit: shift.worktimeMenit };
  const absent = (status) => ({ ...base, status, jamMasuk: null, jamPulang: null, lostTimeMenit: shift.worktimeMenit });
  if (r < 0.03) return absent('izin');
  if (r < 0.055) return absent('sakit');
  if (r < 0.065) return absent('kegiatan_sekolah');
  if (r < 0.075) return absent('alfa');
  const pulang = shift.selesai + Math.floor(rand() * 20);
  if (r < 0.13) {
    const late = 5 + Math.floor(rand() * 40);
    return { ...base, status: 'terlambat', jamMasuk: clock(shift.mulai + late), jamPulang: clock(pulang), lostTimeMenit: late };
  }
  if (r < 0.15) {
    const early = 30 + Math.floor(rand() * 90);
    return { ...base, status: 'pulang_awal', jamMasuk: clock(shift.mulai - 10), jamPulang: clock(shift.selesai - early), lostTimeMenit: early };
  }
  return { ...base, status: 'hadir', jamMasuk: clock(shift.mulai - 25 + Math.floor(rand() * 24)), jamPulang: clock(pulang), lostTimeMenit: 0 };
}

// Lokasi absen contoh (2026-11-20): workshop penempatan peserta. Sekitar 3% peserta disimulasikan absen di workshop lain
// sejak 6 hari terakhir, seolah sudah dirolling tetapi belum dicatat, supaya deteksi anomali penempatan bisa dilihat di demo.
const PRESENT = ['hadir', 'terlambat', 'pulang_awal'];
const OTHER_PLACES = ['Workshop Bener', 'Workshop Noborejo', 'Kantor Canden'];
function placeOf(participant, date, today) {
  const workshop = participant.workshop;
  if (!workshop?.name) return null;
  const home = { id: workshop.dbisId ?? null, nama: workshop.name };
  const rand = seeded(`${participant.kodePeserta}:pindah`);
  if (rand() >= 0.03 || date < addDays(today, -6)) return home;
  const other = OTHER_PLACES.filter((name) => name.toLowerCase() !== workshop.name.toLowerCase());
  return { id: null, nama: other[Math.floor(rand() * other.length)] };
}

export function mockActivity(participant, { from, to, today }) {
  const kode = participant.kodePeserta;
  const attendance = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (!scheduleOf(date)) continue;
    const row = day(kode, date);
    attendance.push({ ...row, lokasi: PRESENT.includes(row.status) && date <= today ? placeOf(participant, date, today) : null });
  }

  const leaves = attendance.filter((d) => LEAVE_REASONS[d.status]).map((d) => ({
    id: `${kode}-${d.tanggal}`, jenis: d.status, mulai: d.tanggal, selesai: d.tanggal,
    alasan: pick(seeded(`${kode}:alasan:${d.tanggal}`), LEAVE_REASONS[d.status]), status: 'disetujui',
  }));
  // Satu izin yang masih menunggu persetujuan atasan, bila periode masih berjalan.
  let next = addDays(today, 1);
  while (!scheduleOf(next)) next = addDays(next, 1);
  if (to >= today && next <= participant.tanggalSelesai) {
    leaves.push({ id: `${kode}-${next}`, jenis: 'izin', mulai: next, selesai: next, alasan: pick(seeded(`${kode}:rencana`), LEAVE_REASONS.izin), status: 'diajukan' });
  }

  // Penilaian berkala dari pembimbing di DBIS, per 30 hari sejak tanggal masuk. Nilai akhir diisi Divisi di E-PKL.
  const rand = seeded(`${kode}:nilai`);
  const evaluations = [];
  for (let start = participant.tanggalMasuk, n = 1; addDays(start, 30) <= today && addDays(start, 30) <= participant.tanggalSelesai; start = addDays(start, 30), n += 1) {
    evaluations.push({
      periode: `Bulan ke-${n}`, tanggal: addDays(start, 30),
      aspek: SCORE_ASPECTS.map((nama) => ({ nama, nilai: 72 + Math.floor(rand() * 24) })),
    });
  }
  return { attendance, leaves, scores: { evaluations } };
}
