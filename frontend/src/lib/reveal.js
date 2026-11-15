// Animasi muncul saat digulir di portal publik, meniru website DTECH Engineering (permintaan pengguna 2026-11-15): elemen
// naik 26px sambil memudar masuk selama 0,7 detik, sekali saja, begitu 12% bagiannya terlihat. Nilai `v-reveal="n"`
// menunda n x 0,08 detik supaya judul, paragraf, dan isi muncul berurutan. Tanpa IntersectionObserver (browser lama,
// test) atau bila pengguna meminta gerak dikurangi, elemen tidak disembunyikan sama sekali.
const STEP_SECONDS = 0.08;
let observer = null;

function canAnimate() {
  return typeof window !== 'undefined'
    && 'IntersectionObserver' in window
    && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function getObserver() {
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('reveal-in');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12 });
  return observer;
}

export const vReveal = {
  mounted(el, { value }) {
    if (!canAnimate()) return;
    el.classList.add('reveal');
    if (value) el.style.transitionDelay = `${value * STEP_SECONDS}s`;
    getObserver().observe(el);
  },
  unmounted(el) {
    observer?.unobserve(el);
  },
};
