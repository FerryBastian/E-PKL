import { onBeforeUnmount, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';

// Memanggil `fn` saat dipasang, tiap `ms` selama tab terlihat, saat tab kembali dibuka, dan saat pindah halaman. Dipakai
// lonceng notifikasi dan penanda tugas: perubahannya tidak perlu seketika, dan Divisi tidak punya stream SSE.
export function usePolling(fn, ms = 60000) {
  const route = useRoute();
  let timer = null;
  const onVisible = () => {
    if (document.visibilityState === 'visible') fn();
  };
  onMounted(() => {
    fn();
    timer = setInterval(onVisible, ms);
    document.addEventListener('visibilitychange', onVisible);
  });
  onBeforeUnmount(() => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  });
  watch(() => route.path, fn);
}
