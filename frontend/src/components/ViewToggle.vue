<script setup>
// Pilihan tampilan daftar (mis. "Per kuota" atau "Semua pelamar"), diletakkan sebaris dengan tab status.
defineProps({
  options: { type: Array, required: true },
  label: { type: String, default: 'Tampilan daftar' },
});
const model = defineModel({ type: String, default: '' });
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    class="mx-2 mb-2 ml-auto flex shrink-0 rounded-md border border-garis p-0.5 md:mx-4 md:ml-auto lg:mb-0"
  >
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      class="inline-flex h-11 items-center rounded-sm px-3 text-sm font-medium transition-colors duration-150 lg:h-10"
      :class="model === o.value ? 'bg-primer-lembut text-tautan' : 'text-teks-lembut hover:bg-permukaan-2 hover:text-teks'"
      :aria-pressed="model === o.value ? 'true' : 'false'"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
