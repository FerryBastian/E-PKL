<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import BackButton from '../components/BackButton.vue';
import BrandLogo from '../components/BrandLogo.vue';
import { useCompanyStore } from '../stores/company';

const route = useRoute();
const company = useCompanyStore();
const title = computed(() => route.meta.title || 'E-PKL');
// Kepala dan isi memakai lebar yang sama supaya judul sejajar dengan kartu formulir di bawahnya.
const width = computed(() => ({ sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-6xl' })[route.meta.width] ?? 'max-w-3xl');
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <!-- Satu-satunya tempat ENERGY 2: kepala halaman publik di atas biru navigasi (DESIGN.md bagian 2 dan 5). -->
    <header class="on-nav bg-nav text-nav-teks print:hidden">
      <div :class="['mx-auto px-4 pb-8 pt-5 md:px-6 lg:pb-10', width]">
        <RouterLink
          :to="{ name: 'beranda-publik' }"
          class="inline-flex min-h-11 items-center gap-3 text-sm"
          :aria-label="`E-PKL ${company.profile.name}, ke beranda`"
        >
          <BrandLogo height-class="h-6" />
          <span class="border-l border-nav-lembut pl-3 text-nav-lembut">{{ company.profile.name }}</span>
        </RouterLink>
        <div class="-ml-3 mt-2">
          <BackButton tone="nav" />
        </div>
        <h1 class="mt-1 text-xl font-semibold text-nav-teks md:text-2xl lg:text-3xl">
          {{ title }}
        </h1>
      </div>
    </header>
    <main :class="['mx-auto w-full flex-1 px-4 py-8 pb-24 md:px-6', width]">
      <slot />
    </main>
  </div>
</template>
