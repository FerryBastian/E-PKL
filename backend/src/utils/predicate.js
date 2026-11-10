// Predikat nilai akhir dari pengaturan evaluation_predicates (baris "nilai_minimal nama", mis. "86 Sangat Baik"):
// predikat dengan nilai minimal tertinggi yang tidak melebihi nilai. Dipakai sertifikat, surat keterangan, dan halaman
// penilaian.
export function predicateOf(nilai, lines) {
  if (nilai === null || nilai === undefined) return null;
  const parsed = lines
    .map((line) => {
      const [min, ...rest] = line.trim().split(/\s+/);
      return { min: Number(min), label: rest.join(' ') };
    })
    .sort((a, b) => b.min - a.min);
  return parsed.find((p) => nilai >= p.min)?.label ?? null;
}
