<script setup>
import { segmentedGroup, segmentedItem } from './button-classes';
// Pilihan tampilan daftar (mis. "Per kuota" atau "Semua calon peserta PKL"), diletakkan sebaris dengan tab status.
// `short` (opsional) dipakai di bawah 768px, karena grup tidak menyusut dan label panjang terpotong di HP; nama yang
// dibacakan tetap `label` lengkap, yang memuat teks pendeknya.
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
      :aria-label="o.short ? o.label : undefined"
      @click="model = o.value"
    >
      <template v-if="o.short">
        <span
          class="md:hidden"
          aria-hidden="true"
        >{{ o.short }}</span>
        <span
          class="max-md:hidden"
          aria-hidden="true"
        >{{ o.label }}</span>
      </template>
      <template v-else>
        {{ o.label }}
      </template>
    </button>
  </div>
</template>
