// Dipakai BaseButton dan RouterLink yang tampil sebagai tombol, supaya keduanya identik.
// Setiap varian harus langsung terbaca sebagai tombol (permintaan klien 2026-11-10): tidak ada lagi tombol yang hanya
// berupa tulisan berwarna. Tingkatannya: primary (solid, satu aksi utama per area), secondary (berbingkai warna merek),
// text (tonal: latar warna merek tipis, untuk aksi pendamping dan Batal), danger (solid bahaya, aksi akhir di dialog
// konfirmasi), danger-soft (tonal bahaya, pembuka aksi berisiko seperti Tolak atau Akhiri PKL).
// whitespace-nowrap: label tombol tidak boleh patah menjadi dua baris (mis. "Kirim ulang" di sel tabel).
// `tombol`: penanda efek tekan di main.css untuk tautan dan label; <button> mendapatkannya tanpa penanda.
const base = 'tombol inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-colors duration-150 '
  + 'disabled:cursor-not-allowed disabled:opacity-60';

const variants = {
  primary: 'bg-primer px-5 text-di-primer shadow-sm hover:bg-primer-hover disabled:hover:bg-primer',
  secondary: 'border border-tautan/50 bg-permukaan px-5 text-tautan hover:border-tautan hover:bg-primer-lembut disabled:hover:border-tautan/50 disabled:hover:bg-permukaan',
  danger: 'bg-bahaya px-5 text-di-bahaya shadow-sm hover:bg-bahaya/90 disabled:hover:bg-bahaya',
  // Latar padat `primer-lembut` (audit 2026-11-19): latar transparan tautan/10 turun ke 4,26:1 di atas latar abu `dasar`
  // dan hover tautan/20 ke sekitar 4,1:1. Kini 4,70:1 terang dan 5,90:1 gelap (BMI 5,19 dan 6,42) di atas latar apa pun;
  // hover memakai bingkai supaya kontras tidak turun.
  text: 'bg-primer-lembut px-4 text-tautan hover:ring-1 hover:ring-inset hover:ring-tautan disabled:hover:ring-0',
  'danger-soft': 'bg-bahaya/10 px-4 text-bahaya hover:bg-bahaya/20 disabled:hover:bg-bahaya/10',
};
export const buttonVariants = Object.keys(variants);

// `compact`: 32px hanya di layar ≥1024px (aksi di baris tabel), tetap 44px di layar lebih kecil.
export function buttonClasses(variant = 'primary', { compact = false, block = false } = {}) {
  return [base, variants[variant], compact ? 'h-11 lg:h-8 lg:px-3' : 'h-11', block ? 'w-full' : ''].join(' ');
}

// Kontrol pilihan (permintaan klien 2026-11-10: tab dan pilihan harus jelas terlihat sebagai tombol).
// `segmented`: pindah sub-halaman atau tampilan (tab kategori, tab di dialog, Per divisi/Semua peserta, jenis periode).
// Item bersambung di wadah `permukaan-2` berbingkai; yang aktif solid `primer` seperti tombol utama.
export const segmentedGroup = 'relative flex max-w-full gap-1 overflow-x-auto rounded-full border border-garis bg-permukaan-2 p-1';
// `dense`: jarak tepi lebih kecil untuk kelompok di kolom sempit (mis. Asal data di panel filter).
export const segmentedItem = (active, { dense = false } = {}) => [
  'tombol inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors duration-150',
  dense ? 'px-3' : 'px-4',
  // Bingkai `tautan`: isi biru merek di atas abu hanya 2.2:1, bingkainya 4.61:1 sebagai penanda pilihan aktif (warna.md).
  active ? 'bg-primer text-di-primer shadow-sm ring-1 ring-inset ring-tautan' : 'text-teks-lembut hover:bg-permukaan hover:text-teks',
].join(' ');
// `chip`: saringan (status beserta jumlahnya, status percakapan). Setiap pilihan berbingkai; yang aktif berlatar warna
// merek tipis dengan bingkai `tautan`, lebih ringan dari segmented supaya tidak bersaing dengan tab di atasnya.
export const chipGroup = 'flex gap-2 overflow-x-auto';
export const chipItem = (active) => [
  'tombol inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm transition-colors duration-150',
  active ? 'border-tautan bg-primer-lembut font-semibold text-tautan' : 'border-garis-kuat/60 bg-permukaan font-medium text-teks hover:border-tautan hover:text-tautan',
].join(' ');
