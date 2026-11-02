<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import BackButton from '../components/BackButton.vue';
import BrandLogo from '../components/BrandLogo.vue';
import { useCompanyStore } from '../stores/company';

// Halaman akun (masuk, lupa kata sandi, buat kata sandi): dua kolom mulai 1024px. Kolom kiri berlatar `nav` memuat
// judul singkat E-PKL; kolom kanan memuat formulir. Di HP kolom kiri tinggal kepala halaman.
const route = useRoute();
const company = useCompanyStore();
const title = computed(() => route.meta.title || 'E-PKL');
</script>

<template>
  <div class="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <aside class="on-nav bg-nav text-nav-teks print:hidden">
      <div class="flex h-full flex-col px-4 pb-6 pt-5 md:px-8 lg:px-12 lg:py-10 xl:px-16">
        <RouterLink
          :to="{ name: 'beranda-publik' }"
          class="inline-flex min-h-11 items-center gap-3 self-start text-sm"
          :aria-label="`E-PKL ${company.profile.name}, ke beranda`"
        >
          <BrandLogo height-class="h-6" />
          <span class="border-l border-nav-lembut pl-3 text-nav-lembut">{{ company.profile.name }}</span>
        </RouterLink>
        <div class="-ml-3 mt-2">
          <BackButton tone="nav" />
        </div>

        <!-- Judul hanya di layar lebar; di HP formulir langsung terlihat di bawah kepala. -->
        <div class="hidden max-w-md flex-1 flex-col justify-center gap-6 py-12 lg:flex">
          <h2 class="text-4xl font-semibold leading-tight">
            Pendaftaran PKL dalam satu tempat.
          </h2>
          <p class="text-lg text-nav-lembut">
            Sekolah dan kampus mendaftarkan siswanya; HRD dan divisi menyeleksi, menempatkan, dan memantau peserta.
          </p>
        </div>
      </div>
    </aside>

    <main class="flex justify-center px-4 pb-24 pt-8 md:px-6 lg:items-center lg:py-12">
      <div class="w-full max-w-md">
        <h1 class="mb-6 text-2xl font-semibold lg:text-3xl">
          {{ title }}
        </h1>
        <slot />
      </div>
    </main>
  </div>
</template>
