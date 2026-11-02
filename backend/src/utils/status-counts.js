// Jumlah per status untuk tab status di halaman daftar. Memakai filter dan pembatasan data yang sama,
// kecuali filter status itu sendiri, supaya setiap tab menunjukkan berapa yang akan tampil bila dipilih.
export async function statusCounts(model, where) {
  const rest = { ...where };
  delete rest.status;
  const rows = await model.groupBy({ by: ['status'], where: rest, _count: { _all: true } });
  return Object.fromEntries(rows.map((row) => [row.status, row._count._all]));
}
