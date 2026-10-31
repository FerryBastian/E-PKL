import { defineStore } from 'pinia';
import { ref } from 'vue';

// Toast hanya untuk konfirmasi berhasil. Kesalahan ditampilkan di halaman (DESIGN.md bagian 6).
export const useToastStore = defineStore('toast', () => {
  const items = ref([]);
  let nextId = 1;

  function dismiss(id) {
    items.value = items.value.filter((item) => item.id !== id);
  }

  function success(message) {
    const id = nextId++;
    items.value.push({ id, message });
    setTimeout(() => dismiss(id), 6000);
  }

  return { items, success, dismiss };
});
