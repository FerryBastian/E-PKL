import { ref } from 'vue';
import { menuFor } from './navigation';

// Tombol Kembali mengikuti cara pengguna tiba, bukan halamannya: halaman menu yang dibuka dari sidebar tidak punya "belakang",
// sedangkan halaman yang sama lewat tautan di halaman lain punya. Halaman detail selalu punya, karena tidak ada menunya.
export const arrivedFromPage = ref(false);
// Halaman boleh mengganti tindakan tombol Kembali untuk sementara (mis. form profil pertama membatalkan pilihan jenis
// akun, 2026-11-17). Selama terisi, tombol selalu tampil. Halaman wajib mengosongkannya saat ditinggalkan.
export const backOverride = ref(null);

// Beranda tiap peran adalah titik awal, dan Lowongan dibuka adalah tab beranda instansi.
const STARTING_PAGES = ['beranda', 'pengajuan-saya', 'lowongan-siswa'];

// Filter dan modal tetap di halaman yang sama, jadi tidak mengubah asal kedatangan walaupun menambah riwayat browser. Tanda
// sidebar ikut diwariskan ke riwayat baru itu, supaya mundur ke sana dari halaman lain tetap dikenali.
export function recordArrival(to, from, history = window.history) {
  if (to.matched[0] === from.matched[0]) {
    if (!arrivedFromPage.value) history.replaceState({ ...history.state, fromMenu: true }, '');
    return;
  }
  arrivedFromPage.value = from.meta.layout === 'app' && !history.state?.fromMenu;
}

// Modal terbuka di atas daftarnya, jadi yang dinilai halaman di belakangnya.
export function showsBack(route, role, arrived) {
  const page = route.meta.modalTitle ? route.matched[0].name : route.name;
  if (STARTING_PAGES.includes(page)) return false;
  return arrived || !menuFor(role).some((item) => item.to.name === page);
}
