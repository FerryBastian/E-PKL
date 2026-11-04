const INTERACTIVE = 'a,button,input,label,select,textarea';

// Baris tabel bisa diklik di mana saja untuk membuka detailnya, supaya pengguna tidak perlu membidik nama. Kontrol di dalam
// baris tetap bekerja sendiri, menyorot teks untuk disalin tidak ikut membuka, dan tautan nama tetap jadi jalan keyboard.
export function openRow(event, open) {
  if (event.target.closest(INTERACTIVE)) return;
  if (String(window.getSelection?.() ?? '')) return;
  open();
}
