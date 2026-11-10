<script setup>
import { computed } from 'vue';
import Moon from '@carbon/icons/es/moon/20';
import Sun from '@carbon/icons/es/sun/20';
import { useThemeStore } from '../stores/theme';
import AppIcon from './AppIcon';

// Satu tombol tema di bilah atas. Ikonnya menunjukkan mode tujuan (bulan saat terang, matahari saat gelap);
// tema awal mengikuti sistem sampai pengguna menekan tombol ini.
const props = defineProps({
  // `app`: bilah atas aplikasi berlatar permukaan. `nav`: header beranda publik berlatar nav.
  tone: { type: String, default: 'app' },
});
const theme = useThemeStore();
const label = computed(() => (theme.isDark ? 'Pakai mode terang' : 'Pakai mode gelap'));
const toneClass = computed(() => (props.tone === 'nav' ? 'text-nav-teks hover:bg-white/10' : 'text-teks hover:bg-permukaan-2'));
</script>

<template>
  <button
    type="button"
    class="inline-flex size-11 shrink-0 items-center justify-center rounded-md"
    :class="toneClass"
    :aria-label="label"
    :title="label"
    @click="theme.toggle()"
  >
    <AppIcon :icon="theme.isDark ? Sun : Moon" />
  </button>
</template>
