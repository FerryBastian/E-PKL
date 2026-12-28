// Skala tampilan aplikasi internal (permintaan pengguna 2026-12-28, DESIGN.md bagian 3): admin, HRD, dan Divisi melihat
// 75% di layar lebar. Ukurannya ada di main.css (`data-skala`), dipasang di <html> supaya dialog dan toast ikut mengecil.
const COMPACT_ROLES = ['admin', 'hrd', 'divisi'];

export function applyDisplayScale(layout, role) {
  const root = document.documentElement;
  if (layout === 'app' && COMPACT_ROLES.includes(role)) root.dataset.skala = 'ringkas';
  else delete root.dataset.skala;
}
