<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ArrowLeft from '@carbon/icons/es/arrow--left/20';
import { backOverride } from '../lib/back-navigation';
import { useAuthStore } from '../stores/auth';
import AppIcon from './AppIcon';

// tone "nav" untuk kepala berlatar biru navigasi; compact menyembunyikan label di bawah 768px (bilah atas aplikasi).
const props = defineProps({
  tone: { type: String, default: 'permukaan' },
  compact: { type: Boolean, default: false },
});

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const zone = (r) => (r.meta.layout === 'app' ? 'app' : 'publik');
// Tanpa riwayat yang cocok: halaman detail kembali ke daftar induknya (meta.parent, atau meta.menu bila sama) bila peran
// pengguna boleh membukanya (detail pendaftaran juga dibuka HRD, daftarnya hanya untuk sekolah), lainnya ke beranda.
const fallback = computed(() => {
  const name = route.meta.parent ?? route.meta.menu;
  const parent = name && router.resolve({ name });
  if (parent && (!parent.meta.roles || auth.hasRole(...parent.meta.roles))) return { name };
  return zone(route) === 'app' ? { name: 'beranda' } : { name: 'beranda-publik' };
});

// history.state.back diisi vue-router. Mundur hanya bila halaman sebelumnya masih di area yang sama, supaya
// pengguna yang sudah masuk tidak terlempar ke halaman masuk atau situs lain (mis. dari tautan email).
function goBack() {
  if (backOverride.value) {
    backOverride.value();
    return;
  }
  const previous = window.history.state?.back;
  const target = typeof previous === 'string' ? router.resolve(previous) : null;
  if (target?.name && zone(target) === zone(route)) router.back();
  else router.push(fallback.value);
}

const toneClasses = computed(() => (props.tone === 'nav'
  ? 'text-nav-teks hover:bg-white/10'
  : 'text-tautan hover:bg-permukaan-2'));
</script>

<template>
  <button
    type="button"
    :class="['inline-flex h-11 shrink-0 items-center gap-2 rounded-md text-sm font-medium', compact ? 'px-2.5 md:px-3' : 'px-3', toneClasses]"
    :aria-label="compact ? 'Kembali ke halaman sebelumnya' : undefined"
    :title="compact ? 'Kembali ke halaman sebelumnya' : undefined"
    @click="goBack"
  >
    <AppIcon :icon="ArrowLeft" />
    <span :class="compact ? 'max-md:hidden' : ''">Kembali</span>
  </button>
</template>
