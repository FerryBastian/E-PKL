<script setup>
import { formatNumber } from '../lib/format';
import BaseButton from './BaseButton.vue';

defineProps({
  page: { type: Number, required: true },
  pageCount: { type: Number, required: true },
  total: { type: Number, required: true },
  noun: { type: String, required: true },
});
defineEmits(['go']);
</script>

<template>
  <nav
    v-if="pageCount > 1"
    aria-label="Halaman daftar"
    class="flex flex-wrap items-center justify-between gap-3 border-t border-garis px-4 py-3"
  >
    <p class="text-sm tabular-nums text-teks-lembut">
      Halaman {{ page }} dari {{ pageCount }}, total {{ formatNumber(total) }} {{ noun }}
    </p>
    <div class="flex gap-2">
      <BaseButton
        variant="secondary"
        :disabled="page <= 1"
        @click="$emit('go', page - 1)"
      >
        Sebelumnya
      </BaseButton>
      <BaseButton
        variant="secondary"
        :disabled="page >= pageCount"
        @click="$emit('go', page + 1)"
      >
        Berikutnya
      </BaseButton>
    </div>
  </nav>
</template>
