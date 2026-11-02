import { addDays } from '../../utils/dates.js';

// Data aktivitas contoh untuk DBIS_MODE=mock (pengembangan dan demo) sampai API DBIS tersedia. Hasilnya tetap sama untuk
// peserta dan tanggal yang sama (acak berbenih kode peserta), jadi membuka ulang halaman tidak mengubah angka.
const LEAVE_REASONS = {
  izin: ['Urusan keluarga', 'Ujian di sekolah', 'Mengurus dokumen kependudukan', 'Kegiatan wajib dari kampus'],
  sakit: ['Demam', 'Sakit perut', 'Kontrol ke dokter', 'Flu dan batuk'],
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
const isWeekend = (date) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

// Jam kerja 08.00–16.00. Lost time = menit terlambat; tidak hadir tanpa keterangan dihitung satu hari kerja (480 menit).
function day(kode, date) {
  const rand = seeded(`${kode}:${date}`);
  const r = rand();
  if (r < 0.04) return { tanggal: date, status: 'izin', jamMasuk: null, jamPulang: null, lostTimeMenit: 0 };
  if (r < 0.07) return { tanggal: date, status: 'sakit', jamMasuk: null, jamPulang: null, lostTimeMenit: 0 };
  if (r < 0.085) return { tanggal: date, status: 'tidak_hadir', jamMasuk: null, jamPulang: null, lostTimeMenit: 480 };
  const pulang = clock(16 * 60 + Math.floor(rand() * 35));
  if (r < 0.16) {
    const late = 5 + Math.floor(rand() * 40);
    return { tanggal: date, status: 'terlambat', jamMasuk: clock(8 * 60 + late), jamPulang: pulang, lostTimeMenit: late };
  }
  return { tanggal: date, status: 'hadir', jamMasuk: clock(7 * 60 + 35 + Math.floor(rand() * 24)), jamPulang: pulang, lostTimeMenit: 0 };
}

export function mockActivity(participant, { from, to, today }) {
  const kode = participant.kodePeserta;
  const attendance = [];
  for (let date = from; date <= to; date = addDays(date, 1)) if (!isWeekend(date)) attendance.push(day(kode, date));

  const leaves = attendance.filter((d) => d.status === 'izin' || d.status === 'sakit').map((d) => ({
    id: `${kode}-${d.tanggal}`, jenis: d.status, mulai: d.tanggal, selesai: d.tanggal,
    alasan: pick(seeded(`${kode}:alasan:${d.tanggal}`), LEAVE_REASONS[d.status]), status: 'disetujui',
  }));
  // Satu izin yang masih menunggu persetujuan atasan, bila periode masih berjalan.
  let next = addDays(today, 1);
  while (isWeekend(next)) next = addDays(next, 1);
  if (to >= today && next <= participant.tanggalSelesai) {
    leaves.push({ id: `${kode}-${next}`, jenis: 'izin', mulai: next, selesai: next, alasan: pick(seeded(`${kode}:rencana`), LEAVE_REASONS.izin), status: 'diajukan' });
  }

  // Penilaian berkala per 30 hari sejak tanggal masuk; nilai akhir hanya setelah periode selesai.
  const rand = seeded(`${kode}:nilai`);
  const evaluations = [];
  for (let start = participant.tanggalMasuk, n = 1; addDays(start, 30) <= today && start < participant.tanggalSelesai; start = addDays(start, 30), n += 1) {
    evaluations.push({
      periode: `Bulan ke-${n}`, tanggal: addDays(start, 30),
      aspek: SCORE_ASPECTS.map((nama) => ({ nama, nilai: 72 + Math.floor(rand() * 24) })),
    });
  }
  const last = evaluations.at(-1);
  const finished = participant.tanggalSelesai < today;
  const nilaiAkhir = finished && last ? Math.round(last.aspek.reduce((sum, a) => sum + a.nilai, 0) / last.aspek.length) : null;
  return { attendance, leaves, scores: { evaluations, nilaiAkhir } };
}
