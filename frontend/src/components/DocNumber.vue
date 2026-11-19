<script setup>
import { ref } from 'vue';
import Copy from '@carbon/icons/es/copy/16';
import AppIcon from './AppIcon';

// Nomor dokumen (REQ-, REG-, PKL-, nomor surat) selalu mono dan bisa disalin (DESIGN.md bagian 2).
const props = defineProps({ value: { type: String, required: true } });
const feedback = ref('');

async function copy() {
  try {
    await navigator.clipboard.writeText(props.value);
    feedback.value = 'Nomor disalin.';
  } catch {
    feedback.value = 'Tidak bisa menyalin otomatis. Pilih nomor lalu salin manual.';
  }
  setTimeout(() => { feedback.value = ''; }, 3000);
}
</script>

<template>
  <span class="inline-flex items-center gap-1">
    <span class="whitespace-nowrap font-mono text-sm tabular-nums">{{ value }}</span>
    <button
      type="button"
      class="inline-flex size-8 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan-2 max-lg:size-11"
      :aria-label="`Salin nomor ${value}`"
      title="Salin nomor"
      @click="copy"
    >
      <AppIcon :icon="Copy" />
    </button>
    <span
      class="text-xs text-teks-samar"
      aria-live="polite"
    >{{ feedback }}</span>
  </span>
</template>
