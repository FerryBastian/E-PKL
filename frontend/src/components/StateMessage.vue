<script setup>
// Empat keadaan halaman data (DESIGN.md bagian 7). Pesan wajib menyebut penyebab; langkah berikutnya lewat slot.
defineProps({
  kind: { type: String, required: true, validator: (v) => ['empty', 'loading', 'error', 'forbidden'].includes(v) },
  message: { type: String, required: true },
});
</script>

<template>
  <div
    :role="kind === 'error' ? 'alert' : kind === 'loading' ? 'status' : undefined"
    class="flex flex-col items-start gap-4 px-4 py-10 md:items-center md:px-6 md:text-center"
  >
    <p
      class="max-w-prose text-base"
      :class="kind === 'error' ? 'text-bahaya' : 'text-teks-lembut'"
    >
      {{ message }}
    </p>
    <div
      v-if="$slots.default"
      class="flex flex-wrap gap-3"
    >
      <slot />
    </div>
  </div>
</template>
