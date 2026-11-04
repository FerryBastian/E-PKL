<script setup>
import { computed, watch } from 'vue';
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

const route = useRoute();
const auth = useAuthStore();
useCompanyStore().load();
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
