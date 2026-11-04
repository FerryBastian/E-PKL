import { defineStore } from 'pinia';
import { ref } from 'vue';

// Toast untuk konfirmasi berhasil dan pemberitahuan pesan masuk. Kesalahan ditampilkan di halaman (DESIGN.md bagian 6).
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

  // Pesan masuk bertahan lebih lama karena pengguna tidak sedang menunggunya. Satu tujuan satu toast: pesan beruntun dari
  // chat yang sama memperbarui toast yang ada, bukan menumpuk.
  function notify({ message, detail, to }) {
    const key = JSON.stringify(to);
    const existing = items.value.find((item) => item.key === key);
    if (existing) {
      existing.detail = detail;
      return;
    }
    const id = nextId++;
    items.value.push({ id, key, kind: 'message', message, detail, to });
    setTimeout(() => dismiss(id), 10000);
  }

  // Menarik toast pesan yang isinya tidak boleh tertinggal di layar, mis. pesan yang dihapus pengirimnya.
  function retract(to) {
    const key = JSON.stringify(to);
    items.value = items.value.filter((item) => item.key !== key);
  }

  return { items, success, notify, dismiss, retract };
});
