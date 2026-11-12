// Pilihan perusahaan aktif superadmin dan tema per perusahaan (docs/multi-perusahaan.md, warna.md bagian 7).
// localStorage bisa tidak tersedia (mode privat, data situs diblokir); pilihan lalu jatuh ke perusahaan pertama.
const STORAGE_KEY = 'epkl-perusahaan';
// Warna bilah browser di HP mengikuti warna navigasi perusahaan.
const NAV_COLORS = { dtech: '#203B68', bmi: '#301213' };

export function readStoredCompany() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeCompany(kode) {
  try {
    localStorage.setItem(STORAGE_KEY, kode);
  } catch {
    // Pilihan hanya berlaku sampai halaman dimuat ulang.
  }
}

// Tema dipasang lewat data-perusahaan di <html>; tanpa perusahaan (tamu, akun instansi) memakai tema bawaan.
export function applyCompanyTheme(company) {
  const root = document.documentElement;
  if (company?.kode) root.dataset.perusahaan = company.kode;
  else delete root.dataset.perusahaan;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', NAV_COLORS[company?.kode] ?? NAV_COLORS.dtech);
}
