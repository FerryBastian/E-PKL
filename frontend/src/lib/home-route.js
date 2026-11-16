// Rute beranda tiap peran. Akun instansi dan mahasiswa tidak punya antrean kerja; berandanya adalah daftar pengajuan atau
// lamarannya. Dipakai penjaga rute (/beranda diarahkan ke sini) dan pengalih akun (berpindah langsung ke sini, karena
// berpindah ke /beranda saat sudah di /beranda tidak menjalankan penjaga rute sama sekali).
const HOME_BY_ROLE = { pemohon: 'pengajuan-saya', mahasiswa: 'lamaran-saya' };

export const homeRouteName = (role) => HOME_BY_ROLE[role] ?? 'beranda';
