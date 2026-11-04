import { defineStore } from 'pinia';
import { ref } from 'vue';

const STORAGE_KEY = 'epkl-sidebar-kecil';

// localStorage bisa tidak tersedia (mode privat, data situs diblokir); sidebar tetap berfungsi, hanya tidak diingat.
function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export const useSidebarStore = defineStore('sidebar', () => {
  const collapsed = ref(readStored());

  function toggle() {
    collapsed.value = !collapsed.value;
    try {
      localStorage.setItem(STORAGE_KEY, collapsed.value ? '1' : '0');
    } catch {
      // Pilihan tetap berlaku sampai halaman dimuat ulang.
    }
  }

  return { collapsed, toggle };
});
