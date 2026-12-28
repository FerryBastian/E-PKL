<script setup>
import { computed, watch, watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import FilePreviewDialog from './components/FilePreviewDialog.vue';
import ToastRegion from './components/ToastRegion.vue';
import AppLayout from './layouts/AppLayout.vue';
import AuthLayout from './layouts/AuthLayout.vue';
import PublicLayout from './layouts/PublicLayout.vue';
import SiteLayout from './layouts/SiteLayout.vue';
import { useAuthStore } from './stores/auth';
import { useFilePreviewStore } from './stores/file-preview';
import { applyCompanyTheme } from './lib/active-company';
import { applyDisplayScale } from './lib/display-scale';

const route = useRoute();
const auth = useAuthStore();
// Tema per perusahaan (docs/multi-perusahaan.md) hanya di aplikasi setelah masuk, mengikuti perusahaan aktif akun.
// Halaman publik, termasuk tautan status dan data diri siswa, selalu memakai tema bawaan.
watchEffect(() => applyCompanyTheme(route.meta.layout === 'app' ? auth.activeCompany : null));
watchEffect(() => applyDisplayScale(route.meta.layout, auth.user?.role));
const preview = useFilePreviewStore();
watch(() => route.fullPath, preview.close);
// Sebelum navigasi pertama selesai, meta.layout belum ada; jangan merender layout internal tanpa pengguna.
const layout = computed(() => {
  if (route.meta.layout === 'public') return PublicLayout;
  if (route.meta.layout === 'auth') return AuthLayout;
  if (route.meta.layout === 'public-home') return SiteLayout;
  if (route.meta.layout === 'app' && auth.isAuthenticated) return AppLayout;
  return null;
});
</script>

<template>
  <component
    :is="layout"
    v-if="layout"
  >
    <!-- Halaman dibuat ulang saat akunnya berganti (Ganti akun, atau masuk dengan akun lain): banyak halaman menentukan
         tampilan dari peran akun sekali saat dibuat, dan data yang sudah dimuat milik akun sebelumnya. Memuat ulang profil
         akun yang sama tidak mengubah id, jadi tidak membuat ulang halaman. -->
    <RouterView :key="auth.user?.id ?? 'tamu'" />
  </component>
  <p
    v-else
    role="status"
    class="p-6 text-base text-teks-lembut"
  >
    Memuat DIIP…
  </p>
  <FilePreviewDialog />
  <ToastRegion />
</template>
