<script setup>
// Baris pembuka halaman daftar: satu kalimat tentang isi halaman di kiri, aksi utama di kanan (DESIGN.md bagian 5).
defineProps({ description: { type: String, required: true } });
</script>

<template>
  <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
    <p class="max-w-prose text-base text-teks-lembut">
      {{ description }}
    </p>
    <div
      v-if="$slots.default"
      class="flex shrink-0 flex-col gap-2 sm:flex-row"
    >
      <slot />
    </div>
  </div>
</template>
