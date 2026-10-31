import { defineStore } from 'pinia';
import { ref } from 'vue';

const STORAGE_KEY = 'epkl-tema';
export const themeOptions = [
  { value: 'light', label: 'Terang' },
  { value: 'dark', label: 'Gelap' },
  { value: 'system', label: 'Ikuti sistem' },
];
const valid = themeOptions.map((option) => option.value);

// localStorage bisa tidak tersedia (mode privat, data situs diblokir); tema tetap berfungsi, hanya tidak diingat.
function readStored() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return valid.includes(value) ? value : 'system';
  } catch {
    return 'system';
  }
}

export const useThemeStore = defineStore('theme', () => {
  const preference = ref(readStored());

  function apply() {
    document.documentElement.dataset.theme = preference.value;
  }

  function set(value) {
    if (!valid.includes(value)) return;
    preference.value = value;
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Pilihan tetap berlaku untuk sesi ini.
    }
    apply();
  }

  return { preference, apply, set };
});
