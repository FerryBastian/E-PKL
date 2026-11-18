<script setup>
import { computed } from 'vue';
import { statusLabel, statusTone } from '../lib/status';

// `label` dan `tone` opsional menimpa label dan warna bawaan status, untuk halaman yang menamai status menurut pekerjaannya
// (mis. surat Draft ditulis "Perlu disetujui" di halaman Surat, 2026-11-18) tanpa mengubah label di halaman lain.
const props = defineProps({
  value: { type: String, required: true },
  label: { type: String, default: '' },
  tone: { type: String, default: '' },
});

const toneClasses = {
  netral: 'bg-permukaan-2 text-teks-lembut',
  warn: 'bg-warn-latar text-warn',
  info: 'bg-info-latar text-info',
  sukses: 'bg-sukses-latar text-sukses',
  bahaya: 'bg-bahaya-latar text-bahaya',
};
const classes = computed(() => toneClasses[props.tone || statusTone(props.value)]);
</script>

<template>
  <span
    class="inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold"
    :class="classes"
  >{{ label || statusLabel(value) }}</span>
</template>
