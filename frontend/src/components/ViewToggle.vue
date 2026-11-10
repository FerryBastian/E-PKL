<script setup>
import { segmentedGroup, segmentedItem } from './button-classes';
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
    :class="[segmentedGroup, 'mx-2 mb-2 ml-auto w-fit shrink-0 md:mx-4 md:ml-auto lg:mb-0']"
  >
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      :class="segmentedItem(model === o.value)"
      :aria-pressed="model === o.value ? 'true' : 'false'"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
