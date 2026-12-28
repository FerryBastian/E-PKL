import { onBeforeUnmount, onMounted, watch } from 'vue';

// Gerak masuk halaman aplikasi (keputusan pengguna 2026-12-28, DESIGN.md bagian 8): saat halaman dibuka, judul lalu tiap
// blok isi naik 10px sambil memudar masuk, berurutan dari atas. Data yang baru datang dari server sesudahnya ikut masuk
// bertahap. Memakai Web Animations API, bukan kelas CSS, supaya setelah selesai tidak ada transform yang tertinggal
// (transform mengubah acuan elemen `fixed`) dan elemen yang disembunyikan lalu ditampilkan lagi tidak bergerak ulang.
export const DURATION_MS = 250;
export const STEP_MS = 40;
// Urutan ke-7 dan seterusnya masuk bersamaan, jadi satu gelombang selalu selesai dalam 490ms.
export const MAX_STEP = 6;
// Isi yang datang lebih lambat dari ini langsung tampil.
const LISTEN_MS = 3000;
const MAX_DEPTH = 3;
// Angka, tombol, dan kalimat yang menyusul di dalam blok ikut gerak bloknya, tidak bergerak sendiri.
const SMALL_PARTS = new Set(['SPAN', 'BUTTON', 'A', 'P', 'LABEL']);

const canAnimate = () => typeof Element !== 'undefined'
  && typeof Element.prototype.animate === 'function'
  && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const isElement = (node) => node.nodeType === 1 && node.tagName !== 'DIALOG';
// Pembungkus tata letak tanpa bingkai atau latar sendiri; anaknya yang terlihat sebagai blok.
const isContainer = (el) => (el.tagName === 'DIV' || el.tagName === 'UL')
  && (el.classList.contains('grid') || el.classList.contains('flex-col'))
  && !el.classList.contains('border');

export function usePageEntrance(main, pageKey) {
  let observer = null;
  let timer = null;
  let containers = new WeakSet();
  let seen = new WeakSet();

  function blocksOf(el, depth = 0) {
    if (!isElement(el)) return [];
    if (depth >= MAX_DEPTH || !isContainer(el)) return [el];
    containers.add(el);
    return [...el.children].flatMap((child) => blocksOf(child, depth + 1));
  }

  // Isi yang masuk ke dalam blok yang sudah tampil: baris tabel atau daftar bergiliran, selain itu satu kesatuan.
  function rowsOf(el) {
    const rows = [...el.querySelectorAll('tbody > tr, ul > li')].filter((row) => !row.parentElement.closest('li, dialog'));
    if (rows.length > 1) return rows;
    return SMALL_PARTS.has(el.tagName) ? [] : [el];
  }

  function play(elements) {
    const visible = elements.filter((el) => {
      if (seen.has(el)) return false;
      seen.add(el);
      const box = el.getBoundingClientRect();
      return box.height > 1 && box.top < window.innerHeight && box.bottom > 0;
    });
    visible.forEach((el, index) => {
      el.animate(
        [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }],
        { duration: DURATION_MS, delay: Math.min(index, MAX_STEP) * STEP_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' },
      );
    });
  }

  function onMutations(records) {
    const added = [];
    for (const { target, addedNodes } of records) {
      if (target.closest('dialog')) continue;
      for (const node of addedNodes) {
        if (!isElement(node) || !node.isConnected) continue;
        const inPage = target === main.value || containers.has(target);
        added.push(...(inPage ? blocksOf(node) : rowsOf(node)));
      }
    }
    if (added.length) play(added);
  }

  function stop() {
    observer?.disconnect();
    observer = null;
    clearTimeout(timer);
    window.removeEventListener('pointerdown', stop, true);
    window.removeEventListener('keydown', stop, true);
  }

  function start() {
    stop();
    if (!main.value || !canAnimate()) return;
    containers = new WeakSet();
    seen = new WeakSet();
    play([...main.value.children].flatMap((el) => blocksOf(el)));
    observer = new MutationObserver(onMutations);
    observer.observe(main.value, { childList: true, subtree: true });
    timer = setTimeout(stop, LISTEN_MS);
    // Perubahan sesudah pengguna mulai bekerja (menyaring, membuka baris) adalah hasil tindakannya, bukan halaman baru.
    window.addEventListener('pointerdown', stop, true);
    window.addEventListener('keydown', stop, true);
  }

  onMounted(start);
  watch(pageKey, start, { flush: 'post' });
  onBeforeUnmount(stop);
}
