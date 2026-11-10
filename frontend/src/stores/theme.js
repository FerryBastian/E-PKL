import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

const STORAGE_KEY = 'epkl-tema';
const CHOICES = ['light', 'dark'];

// Tanpa pilihan tersimpan, tema mengikuti mode sistem (`data-theme="system"` di main.css). Pilihan lama "system"
// dari versi tiga opsi dibaca sebagai belum memilih. localStorage bisa tidak tersedia (mode privat, data situs
// diblokir); tema tetap berfungsi, hanya tidak diingat.
function readStored() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return CHOICES.includes(value) ? value : null;
  } catch {
    return null;
  }
}

const darkQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export const useThemeStore = defineStore('theme', () => {
  const choice = ref(readStored());
  const systemDark = ref(darkQuery?.matches ?? false);
  darkQuery?.addEventListener?.('change', (event) => { systemDark.value = event.matches; });

  const isDark = computed(() => (choice.value ? choice.value === 'dark' : systemDark.value));

  function apply() {
    document.documentElement.dataset.theme = choice.value ?? 'system';
  }

  // Satu tombol: selalu berganti ke kebalikan tema yang sedang tampil, lalu pilihan itu diingat.
  function toggle() {
    choice.value = isDark.value ? 'light' : 'dark';
    try {
      localStorage.setItem(STORAGE_KEY, choice.value);
    } catch {
      // Pilihan tetap berlaku untuk sesi ini.
    }
    apply();
  }

  return { isDark, apply, toggle };
});
