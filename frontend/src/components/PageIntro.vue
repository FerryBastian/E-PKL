<script setup>
// Baris pembuka halaman daftar: aksi utama di kanan, dan satu kalimat pendek di kiri bila memang perlu (DESIGN.md bagian 5).
defineProps({ description: { type: String, default: '' } });
</script>

<template>
  <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
    <p
      v-if="description"
      class="max-w-prose text-base text-teks-lembut"
    >
      {{ description }}
    </p>
    <div
      v-if="$slots.default"
      class="flex shrink-0 flex-col gap-2 sm:flex-row md:ml-auto"
    >
      <slot />
    </div>
  </div>
</template>
