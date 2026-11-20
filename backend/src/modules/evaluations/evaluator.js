import { prisma } from '../../config/prisma.js';
import { addDays, daysBetween, toDateString } from '../../utils/dates.js';

// Divisi penilai (permintaan klien 2026-11-20): peserta yang pernah dirolling dinilai oleh divisi yang paling lama ia
// ikuti selama periode PKL, bukan oleh penempatan terakhirnya. Lama dihitung dalam hari dari rolling yang sudah
// diterapkan, dan penempatan sekarang dihitung sampai tanggal selesai. Bila sama lama, yang dipilih divisi yang diikuti
// lebih akhir. Workshop penilainya adalah workshop paling lama di divisi itu, dengan aturan seri yang sama. Perbantuan
// tidak dihitung karena tidak memindahkan penempatan.

const later = (a, b) => (a > b ? a : b);
const earlier = (a, b) => (a < b ? a : b);

// `rollings`: rolling yang sudah diterapkan untuk satu peserta. Tanpa rolling, penilainya penempatan sekarang.
export function longestUnit(participant, rollings) {
  const current = { divisionId: participant.divisionId, workshopId: participant.workshopId ?? null };
  if (!rollings.length) return current;
  const masuk = toDateString(participant.tanggalMasuk);
  const selesai = toDateString(participant.tanggalSelesai);
  const sorted = [...rollings].sort((a, b) => a.tanggalMulai - b.tanggalMulai || a.id - b.id);
  // Penempatan awal diambil dari asal rolling pertama; penempatan terakhir dari data peserta, supaya ubah penempatan
  // langsung oleh HRD setelah rolling tetap terhitung.
  const segments = [];
  let start = masuk;
  let unit = { divisionId: sorted[0].fromDivisionId, workshopId: sorted[0].fromWorkshopId ?? null };
  for (const rolling of sorted) {
    const mulai = toDateString(rolling.tanggalMulai);
    segments.push({ ...unit, start, end: addDays(mulai, -1) });
    start = mulai;
    unit = { divisionId: rolling.toDivisionId, workshopId: rolling.toWorkshopId ?? null };
  }
  segments.push({ ...current, start, end: selesai });

  const longest = (list, keyOf) => {
    const totals = new Map();
    list.forEach((segment, order) => {
      const days = Math.max(0, daysBetween(later(segment.start, masuk), earlier(segment.end, selesai)) + 1);
      const total = totals.get(keyOf(segment)) ?? { days: 0 };
      totals.set(keyOf(segment), { days: total.days + days, order, segment });
    });
    return [...totals.values()].sort((a, b) => b.days - a.days || b.order - a.order)[0].segment;
  };
  const { divisionId } = longest(segments, (s) => s.divisionId);
  const { workshopId } = longest(segments.filter((s) => s.divisionId === divisionId), (s) => s.workshopId ?? 0);
  return { divisionId, workshopId };
}

// Penilai untuk peserta yang cocok dengan `participantWhere` dan pernah dirolling: Map participantId -> { divisionId, workshopId }.
export async function rolledEvaluators(participantWhere, db = prisma) {
  const rows = await db.placementChange.findMany({
    where: { jenis: 'rolling', appliedAt: { not: null }, participant: participantWhere },
    select: {
      id: true, participantId: true, fromDivisionId: true, fromWorkshopId: true, toDivisionId: true, toWorkshopId: true, tanggalMulai: true,
      participant: { select: { tanggalMasuk: true, tanggalSelesai: true, divisionId: true, workshopId: true } },
    },
  });
  const byParticipant = new Map();
  for (const row of rows) byParticipant.set(row.participantId, [...(byParticipant.get(row.participantId) ?? []), row]);
  return new Map([...byParticipant].map(([id, list]) => [id, longestUnit(list[0].participant, list)]));
}

// Filter peserta menurut satuan penilai. `plain` berlaku untuk peserta tanpa rolling (penempatan sekarang), `matches`
// memeriksa penilai peserta yang pernah dirolling.
export function evaluatorFilter(rolled, plain, matches) {
  const ids = [...rolled.keys()];
  return { OR: [{ ...plain, id: { notIn: ids } }, { id: { in: ids.filter((id) => matches(rolled.get(id))) } }] };
}

const unitSelect = { id: true, name: true, aspekPenilaian: true, aspekKepribadian: true, kompetensiKeahlian: true };

// Mengganti divisi dan workshop baris peserta dengan satuan penilainya, supaya kompetensi, kompetensi keahlian, PIC yang
// diberi tahu, dan pengelompokan per divisi mengikuti penilai. Penempatan sekarang tetap terbaca di `penempatanSekarang`
// bila berbeda dari penilai. Baris harus memuat id, divisionId, workshopId, division, dan workshop.
export async function withEvaluator(rows, db = prisma) {
  if (!rows.length) return rows;
  const rolled = await rolledEvaluators({ id: { in: rows.map((r) => r.id) } }, db);
  const moved = rows.filter((r) => {
    const unit = rolled.get(r.id);
    return unit && (unit.divisionId !== r.divisionId || unit.workshopId !== (r.workshopId ?? null));
  });
  if (!moved.length) return rows;
  const units = moved.map((r) => rolled.get(r.id));
  const [divisions, workshops] = await Promise.all([
    db.division.findMany({ where: { id: { in: units.map((u) => u.divisionId) } }, select: unitSelect }),
    db.workshop.findMany({ where: { id: { in: units.map((u) => u.workshopId).filter(Boolean) } }, select: unitSelect }),
  ]);
  const division = new Map(divisions.map((d) => [d.id, d]));
  const workshop = new Map(workshops.map((w) => [w.id, w]));
  const brief = (unit) => unit && { id: unit.id, name: unit.name };
  return rows.map((row) => {
    if (!moved.includes(row)) return row;
    const unit = rolled.get(row.id);
    return {
      ...row,
      divisionId: unit.divisionId, workshopId: unit.workshopId,
      division: division.get(unit.divisionId), workshop: unit.workshopId ? workshop.get(unit.workshopId) : null,
      penempatanSekarang: { division: brief(row.division), workshop: brief(row.workshop) },
    };
  });
}
