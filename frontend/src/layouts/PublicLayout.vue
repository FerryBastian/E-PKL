<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import BrandLogo from '../components/BrandLogo.vue';

const route = useRoute();
const title = computed(() => route.meta.title || 'E-PKL');
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <!-- Satu-satunya tempat ENERGY 2: kepala halaman publik di atas biru navigasi (DESIGN.md bagian 2 dan 5). -->
    <header class="on-nav bg-nav text-nav-teks">
      <div class="mx-auto max-w-3xl px-4 pb-8 pt-5 md:px-6 lg:pb-10">
        <RouterLink
          :to="{ name: 'beranda-publik' }"
          class="inline-flex min-h-11 items-center gap-3 text-sm"
          aria-label="E-PKL DTech Engineering, ke beranda"
        >
          <BrandLogo height-class="h-6" />
          <span class="border-l border-nav-lembut pl-3 text-nav-lembut">DTech Engineering</span>
        </RouterLink>
        <h1 class="mt-3 text-xl font-semibold text-nav-teks md:text-2xl lg:text-3xl">
          {{ title }}
        </h1>
      </div>
    </header>
    <main class="mx-auto w-full max-w-3xl flex-1 px-4 py-8 pb-24 md:px-6">
      <slot />
    </main>
  </div>
</template>
