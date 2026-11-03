import { defineStore } from 'pinia';
import { ref } from 'vue';

// Urutan baris yang sedang terlihat di daftar, supaya modal detail bisa pindah ke baris sebelum atau sesudahnya tanpa
// ditutup. Diisi saat baris dibuka dan dikosongkan saat halaman daftar ditinggalkan.
export const useDetailSequenceStore = defineStore('detailSequence', () => {
  const ids = ref([]);
  const label = ref('');
  function set(next = [], nextLabel = '') {
    ids.value = next;
    label.value = nextLabel;
  }
  return { ids, label, set };
});
