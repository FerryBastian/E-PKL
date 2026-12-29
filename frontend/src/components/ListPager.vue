<script setup>
import { computed, useId } from 'vue';
import ChevronLeft from '@carbon/icons/es/chevron--left/20';
import ChevronRight from '@carbon/icons/es/chevron--right/20';
import { formatNumber } from '../lib/format';
import AppIcon from './AppIcon';

// Paginasi di kaki daftar: rentang baris di kiri; pilihan baris per halaman (bila `pageSizes` diisi), panah, dan
// "Hal. x / y" di kanan.
const props = defineProps({
  page: { type: Number, required: true },
  pageCount: { type: Number, required: true },
  total: { type: Number, required: true },
  noun: { type: String, required: true },
  // Jumlah baris per halaman untuk teks rentang "1–20 dari 72". Tanpa nilai ini hanya total yang tampil.
  perPage: { type: Number, default: 0 },
  pageSizes: { type: Array, default: () => [] },
  // Tetap tampil walau isinya hanya satu halaman (tab Kebutuhan PKL, permintaan pengguna 2026-12-29).
  always: { type: Boolean, default: false },
});
defineEmits(['go', 'size']);

const selectId = useId();
// Tetap tampil walau hanya satu halaman bila pilihan baris per halaman masih bisa mengubah isi daftar.
const visible = computed(() => props.always || props.pageCount > 1 || (props.pageSizes.length > 0 && props.total > Math.min(...props.pageSizes)));
const range = computed(() => {
  if (!props.perPage) return `Total ${formatNumber(props.total)} ${props.noun}`;
  const from = (props.page - 1) * props.perPage + 1;
  const to = Math.min(props.page * props.perPage, props.total);
  return `${formatNumber(from)}–${formatNumber(to)} dari ${formatNumber(props.total)} ${props.noun}`;
});
const arrow = 'inline-flex size-11 items-center justify-center rounded-full border border-garis-kuat bg-permukaan text-tautan '
  + 'transition-colors duration-150 hover:bg-primer-lembut disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-permukaan';
</script>

<template>
  <nav
    v-if="visible"
    aria-label="Halaman daftar"
    class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-garis px-4 py-3"
  >
    <p class="text-sm tabular-nums text-teks-lembut">
      {{ range }}
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <template v-if="pageSizes.length">
        <label
          :for="selectId"
          class="sr-only"
        >Baris per halaman</label>
        <select
          :id="selectId"
          :value="perPage"
          class="h-11 rounded-md border border-garis-kuat bg-permukaan px-3 text-sm tabular-nums text-teks"
          @change="$emit('size', Number($event.target.value))"
        >
          <option
            v-for="size in pageSizes"
            :key="size"
            :value="size"
          >
            {{ size }} / halaman
          </option>
        </select>
      </template>
      <!-- Panah dan nomor halaman satu kelompok supaya tetap sebaris saat kaki daftar terlipat di HP. -->
      <div class="flex items-center gap-2">
        <button
          type="button"
          :class="arrow"
          :disabled="page <= 1"
          aria-label="Halaman sebelumnya"
          title="Halaman sebelumnya"
          @click="$emit('go', page - 1)"
        >
          <AppIcon :icon="ChevronLeft" />
        </button>
        <span class="min-w-16 text-center text-sm tabular-nums text-teks">
          Hal. {{ page }} / {{ pageCount }}
        </span>
        <button
          type="button"
          :class="arrow"
          :disabled="page >= pageCount"
          aria-label="Halaman berikutnya"
          title="Halaman berikutnya"
          @click="$emit('go', page + 1)"
        >
          <AppIcon :icon="ChevronRight" />
        </button>
      </div>
    </div>
  </nav>
</template>
