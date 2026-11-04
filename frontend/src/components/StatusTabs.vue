<script setup>
import { computed } from 'vue';
import { formatNumber } from '../lib/format';

// Filter status berupa deret tombol dengan jumlahnya (meta.statusCounts dari API daftar), menggantikan dropdown status.
// Jumlah mengikuti filter lain yang sedang aktif; "Semua" adalah totalnya. `includeAll` dimatikan bila nilai kosong punya arti lain.
const props = defineProps({
  options: { type: Array, required: true },
  counts: { type: Object, default: null },
  label: { type: String, required: true },
  includeAll: { type: Boolean, default: true },
});
const model = defineModel({ type: String, default: '' });

const total = computed(() => Object.values(props.counts ?? {}).reduce((sum, n) => sum + n, 0));
const items = computed(() => [
  ...(props.includeAll ? [{ value: '', label: 'Semua', count: total.value }] : []),
  ...props.options.map((o) => ({ ...o, count: props.counts?.[o.value] ?? 0 })),
]);
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    class="flex gap-1 overflow-x-auto px-2 py-2 md:px-4"
  >
    <button
      v-for="item in items"
      :key="item.value"
      type="button"
      :aria-pressed="model === item.value ? 'true' : 'false'"
      class="inline-flex h-11 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors duration-150"
      :class="model === item.value ? 'bg-primer-lembut text-tautan' : 'text-teks-lembut hover:bg-permukaan-2 hover:text-teks'"
      @click="model = item.value"
    >
      {{ item.label }}
      <span
        v-if="counts"
        class="min-w-6 rounded-sm px-1.5 py-0.5 text-center text-xs tabular-nums"
        :class="model === item.value ? 'bg-primer text-di-primer' : item.count ? 'bg-permukaan-2 text-teks' : 'text-teks-samar'"
      >{{ formatNumber(item.count) }}</span>
    </button>
  </div>
</template>
