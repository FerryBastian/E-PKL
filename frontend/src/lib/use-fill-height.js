import { onBeforeUnmount, onMounted } from 'vue';

// Panel yang mengisi sisa tinggi layar (chat): posisi atasnya diukur dan disimpan di --isi-atas, lalu CSS menghitung
// tingginya. Angka tetap di CSS tidak tahu judul halaman dan pemberitahuan di atasnya, sehingga kotak tulis pesan
// terdorong ke luar layar di HP (audit 2026-11-19). Diukur ulang saat ukuran layar atau isi di atasnya berubah.
export function useFillHeight(target) {
  let observer = null;
  const update = () => {
    const el = target.value;
    if (!el) return;
    el.style.setProperty('--isi-atas', `${Math.max(0, el.getBoundingClientRect().top + window.scrollY)}px`);
  };
  onMounted(() => {
    update();
    window.addEventListener('resize', update);
    // Mengamati <main>: judul atau pemberitahuan yang muncul belakangan mengubah tingginya. Perubahan tinggi panel sendiri
    // tidak menggeser posisi atasnya, jadi pengukuran ulang langsung stabil.
    const main = target.value?.closest('main');
    if (main && typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(update);
      observer.observe(main);
    }
  });
  onBeforeUnmount(() => {
    window.removeEventListener('resize', update);
    observer?.disconnect();
  });
  return update;
}
