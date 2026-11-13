import { computed, onBeforeUnmount, watch } from 'vue';
import { useRoute } from 'vue-router';
import { getChatUnread } from '../api/messages';
import { useAuthStore } from '../stores/auth';
import { useChatInboxStore } from '../stores/chat-inbox';
import { useToastStore } from '../stores/toast';
import { subscribeChat } from './chat-events';
import { chatPreview } from './chat-files';

const COUNT_PREFIX = /^\(\d+\) /;

// Pemberitahuan pesan masuk di seluruh aplikasi, dipasang di kerangka aplikasi. Setiap event chat memuat ulang chat yang
// belum dibaca. Angkanya menghitung pengirim, jadi tidak naik pada pesan kedua dari pengirim yang sama; pesan baru dikenali
// dari id pesan terakhir yang lebih besar dari sebelumnya, sehingga tanda baca dan pembukaan halaman tidak ikut
// memberi tahu. Admin dan HRD menghitung sendiri-sendiri, jadi penanda masing-masing hilang saat chat dibuka pihak itu.
export function useChatNotifications() {
  const route = useRoute();
  const auth = useAuthStore();
  const inbox = useChatInboxStore();
  const toast = useToastStore();

  const isStaff = computed(() => auth.hasRole('admin', 'hrd'));
  const enabled = computed(() => isStaff.value || (auth.hasRole('pemohon') && Boolean(auth.user?.school) && !auth.user?.institutionPending));
  const inChat = (latest) => (isStaff.value
    ? route.name === 'pesan-instansi-detail' && Number(route.params.id) === latest.threadId
    : route.name === 'pesan-hrd');

  // Toast terakhir dicatat supaya bisa ditarik: pesan yang dihapus pengirimnya tidak boleh tertinggal di layar penerima.
  let announced = null;
  function announce(latest) {
    const to = isStaff.value ? { name: 'pesan-instansi-detail', params: { id: latest.threadId } } : { name: 'pesan-hrd' };
    toast.notify({ message: `Pesan baru dari ${isStaff.value ? latest.schoolName : 'HRD'}`, detail: chatPreview(latest), to });
    announced = { id: latest.id, to };
  }
  function retractIfGone(latest) {
    if (!announced || latest?.id >= announced.id) return;
    toast.retract(announced.to);
    announced = null;
  }

  // Beberapa event bisa berurutan rapat, jadi hanya respons dari permintaan terakhir yang dipakai.
  let latestRequest = 0;
  let loaded = false;
  let lastSeenId = 0;
  async function refresh() {
    const ticket = ++latestRequest;
    try {
      const { count, latest } = await getChatUnread(isStaff.value);
      if (ticket !== latestRequest) return;
      const isNew = loaded && latest && latest.id > lastSeenId;
      loaded = true;
      lastSeenId = latest?.id ?? 0;
      inbox.count = count;
      retractIfGone(latest);
      if (isNew && !inChat(latest)) announce(latest);
    } catch {
      // Penanda tetap pada nilai terakhir; event berikutnya atau sambungan ulang memuatnya lagi.
    }
  }

  let stopEvents = null;
  function stop() {
    stopEvents?.();
    stopEvents = null;
    latestRequest += 1;
    loaded = false;
    lastSeenId = 0;
    announced = null;
    inbox.count = 0;
  }
  // Mengikuti id akun, bukan sekadar aktif atau tidak: Ganti akun dari instansi ke HRD tetap aktif, tetapi jumlah dan
  // kanal stream-nya milik akun lain.
  const subscriber = computed(() => (enabled.value ? auth.user.id : null));
  watch(subscriber, (id) => {
    stop();
    if (id === null) return;
    refresh();
    stopEvents = subscribeChat(isStaff.value, refresh, { restart: true });
  }, { immediate: true });

  function syncTitle() {
    const title = document.title.replace(COUNT_PREFIX, '');
    document.title = inbox.count ? `(${inbox.count}) ${title}` : title;
  }
  // Judul ditulis router saat berpindah halaman, jadi disusulkan sesudahnya.
  watch([() => inbox.count, () => route.fullPath], syncTitle, { flush: 'post', immediate: true });

  onBeforeUnmount(() => {
    stop();
    syncTitle();
  });
}
