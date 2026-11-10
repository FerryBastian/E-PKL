<script setup>
import { useId } from 'vue';
import { formatNumber } from '../lib/format';

// Pilihan perusahaan di atas daftar lowongan (docs/multi-perusahaan.md), meniru cara portal rekrutmen grup menyaring
// lowongan: pengunjung memilih perusahaannya, bukan membuka menu. Tombol perusahaan memakai warna perusahaannya sendiri
// (data-perusahaan di tombol itu, warna.md bagian 7); halamannya tetap bertema bawaan.
const props = defineProps({
  // [{ kode, namaSingkat, count }]; count boleh null bila jumlahnya belum diketahui.
  companies: { type: Array, required: true },
  total: { type: Number, default: null },
  modelValue: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);
const labelId = useId();
const choose = (kode) => { if (kode !== props.modelValue) emit('update:modelValue', kode); };
const countLabel = (count) => {
  if (count === null || count === undefined) return '';
  return count ? `${formatNumber(count)} lowongan` : 'Belum ada lowongan';
};
const options = () => [{ kode: '', namaSingkat: 'Semua', count: props.total }, ...props.companies];
</script>

<template>
  <div class="flex flex-col gap-2">
    <p
      :id="labelId"
      class="text-sm font-medium text-teks"
    >
      Perusahaan
    </p>
    <div
      role="group"
      :aria-labelledby="labelId"
      class="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap"
    >
      <button
        v-for="c in options()"
        :key="c.kode || 'semua'"
        type="button"
        :data-perusahaan="c.kode || undefined"
        :aria-pressed="modelValue === c.kode ? 'true' : 'false'"
        class="flex min-h-14 min-w-0 flex-col items-start justify-center gap-0.5 rounded-lg border px-3 py-2 text-left transition-colors duration-150 sm:min-w-36 sm:px-4"
        :class="modelValue === c.kode ? 'border-tautan bg-primer-lembut ring-1 ring-tautan' : 'border-garis-kuat/60 bg-permukaan hover:border-tautan'"
        @click="choose(c.kode)"
      >
        <span
          class="font-semibold leading-tight"
          :class="modelValue === c.kode ? 'text-tautan' : 'text-teks'"
        >{{ c.namaSingkat }}</span>
        <span
          v-if="countLabel(c.count)"
          class="truncate text-xs tabular-nums text-teks-lembut sm:text-sm"
        >{{ countLabel(c.count) }}</span>
      </button>
    </div>
  </div>
</template>
