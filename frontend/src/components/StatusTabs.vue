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
  // Judul kecil yang terlihat di depan deret (mis. "Status"), supaya jelas deret ini saringan isi daftar, bukan pindah halaman.
  caption: { type: String, default: '' },
});
const model = defineModel({ type: String, default: '' });

const total = computed(() => Object.values(props.counts ?? {}).reduce((sum, n) => sum + n, 0));
const items = computed(() => [
  ...(props.includeAll ? [{ value: '', label: 'Semua', count: total.value }] : []),
  ...props.options.map((o) => ({ ...o, count: props.counts?.[o.value] ?? 0 })),
]);
</script>

<template>
  <!-- Tab status bergaya daftar (GitHub/GitLab): tulisan dengan garis bawah tebal dan lencana jumlah, menempel di tepi atas
       kartu. Lebih ringan dari tombol berbingkai supaya tidak bersaing dengan kontrol pindah bagian di atas kartu, tetapi
       tetap jelas bisa diklik: latar tipis saat disentuh, garis 3px dan tulisan tebal saat aktif. -->
  <div
    role="group"
    :aria-label="label"
    class="relative flex gap-1 overflow-x-auto border-b border-garis px-2 md:px-4"
  >
    <span
      v-if="caption"
      class="mr-1 inline-flex shrink-0 items-center px-2 text-sm font-medium text-teks-lembut"
      aria-hidden="true"
    >{{ caption }}</span>
    <button
      v-for="item in items"
      :key="item.value"
      type="button"
      :aria-pressed="model === item.value ? 'true' : 'false'"
      class="relative inline-flex h-11 shrink-0 items-center gap-2 rounded-t-md px-3 text-sm transition-colors duration-150 after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-full"
      :class="model === item.value ? 'font-semibold text-tautan after:bg-tautan' : 'font-medium text-teks-lembut hover:bg-permukaan-2 hover:text-teks after:bg-transparent'"
      @click="model = item.value"
    >
      {{ item.label }}
      <span
        v-if="counts"
        class="min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums"
        :class="model === item.value ? 'bg-primer text-di-primer' : item.count ? 'bg-permukaan-2 text-teks' : 'text-teks-samar'"
      >{{ formatNumber(item.count) }}</span>
    </button>
  </div>
</template>
