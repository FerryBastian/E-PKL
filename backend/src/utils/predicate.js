// Predikat nilai dari pengaturan evaluation_predicates. Setiap baris: nilai minimal, huruf (boleh tidak ada), lalu nama,
// mis. "90 A Sangat Baik" atau "86 Sangat Baik". Nilai memakai predikat dengan nilai minimal tertinggi yang tidak
// melebihinya. Huruf dipakai daftar nilai sertifikat, nama dipakai depan sertifikat dan surat keterangan.
const parse = (line) => {
  const [min, ...rest] = line.trim().split(/\s+/);
  const huruf = /^[A-E][+-]?$/.test(rest[0] ?? '') && rest.length > 1 ? rest.shift() : null;
  return { min: Number(min), huruf, nama: rest.join(' ') };
};

export function gradeOf(nilai, lines) {
  if (nilai === null || nilai === undefined) return null;
  const found = lines.map(parse).sort((a, b) => b.min - a.min).find((p) => nilai >= p.min);
  return found ? { huruf: found.huruf, nama: found.nama } : null;
}

export const predicateOf = (nilai, lines) => gradeOf(nilai, lines)?.nama ?? null;
