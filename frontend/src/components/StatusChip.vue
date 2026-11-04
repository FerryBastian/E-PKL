<script setup>
import { computed } from 'vue';
import { statusLabel, statusTone } from '../lib/status';

const props = defineProps({ value: { type: String, required: true } });

const toneClasses = {
  netral: 'bg-permukaan-2 text-teks-lembut',
  warn: 'bg-warn-latar text-warn',
  info: 'bg-info-latar text-info',
  sukses: 'bg-sukses-latar text-sukses',
  bahaya: 'bg-bahaya-latar text-bahaya',
};
const classes = computed(() => toneClasses[statusTone(props.value)]);
</script>

<template>
  <span
    class="inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold"
    :class="classes"
  >{{ statusLabel(value) }}</span>
</template>
