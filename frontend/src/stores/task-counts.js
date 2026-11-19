import { defineStore } from 'pinia';
import { ref } from 'vue';
import { pendingTasks } from '../api/dashboard';

// Tugas tertunda per menu (kunci: nama rute menu) untuk penanda sidebar dan bilah bawah (permintaan pengguna 2026-11-19).
// Angkanya sama dengan antrean Beranda dan baru hilang setelah tugasnya diselesaikan.
export const useTaskCountsStore = defineStore('task-counts', () => {
  const counts = ref({});
  async function refresh() {
    try {
      counts.value = await pendingTasks();
    } catch {
      // Penanda tetap pada nilai terakhir; pemeriksaan berikutnya mencoba lagi.
    }
  }
  const reset = () => { counts.value = {}; };
  return { counts, refresh, reset };
});
