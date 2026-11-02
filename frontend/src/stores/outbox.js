import { defineStore } from 'pinia';
import { ref } from 'vue';
import { listOutbox } from '../api/notifications';

// Jumlah pesan keluar yang gagal terkirim untuk penanda di header (admin dan HRD). Dimuat ulang saat berpindah halaman
// dan setelah kirim ulang di halaman Pesan keluar; bila gagal dimuat, penanda disembunyikan.
export const useOutboxStore = defineStore('outbox', () => {
  const failed = ref(0);

  async function refresh() {
    try {
      failed.value = (await listOutbox({ status: 'failed', limit: 1 })).meta.total;
    } catch {
      failed.value = 0;
    }
  }

  return { failed, refresh };
});
