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
import { useCompanyStore } from './stores/company';
import { useFilePreviewStore } from './stores/file-preview';
import { applyCompanyTheme } from './lib/active-company';

const route = useRoute();
const auth = useAuthStore();
const company = useCompanyStore();
// Tema per perusahaan (docs/multi-perusahaan.md): halaman aplikasi mengikuti perusahaan aktif akun; halaman publik mengikuti
// perusahaan di alamat atau pengajuan yang dibuka. Tanpa perusahaan, tema bawaan.
watchEffect(() => applyCompanyTheme(route.meta.layout === 'app' ? auth.activeCompany : (company.kode ? { kode: company.kode } : null)));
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
    <RouterView />
  </component>
  <p
    v-else
    role="status"
    class="p-6 text-base text-teks-lembut"
  >
    Memuat E-PKL…
  </p>
  <FilePreviewDialog />
  <ToastRegion />
</template>
