<script setup>
import { formatNumber } from '../lib/format';

// Satu tile di pita ringkasan berlatar `nav` (Beranda dan Monitoring). Tile `focal` berlatar terang (`nav-aktif`) di tengah
// panel gelap: satu-satunya aksen di pita itu. Keterangan rinci disembunyikan di HP supaya layar pertama tetap ringkas.
defineProps({
  to: { type: Object, required: true },
  label: { type: String, required: true },
  value: { type: Number, required: true },
  hint: { type: String, default: '' },
  focal: { type: Boolean, default: false },
});
</script>

<template>
  <RouterLink
    :to="to"
    class="flex h-full flex-col gap-1 rounded-md p-3 transition-colors md:p-4 duration-150"
    :class="focal ? 'bg-nav-aktif text-di-nav-aktif ring-1 ring-nav-lembut hover:ring-2 md:p-5' : 'bg-nav-panel hover:ring-1 hover:ring-nav-lembut'"
  >
    <span
      class="text-sm"
      :class="focal ? 'font-semibold text-di-nav-aktif' : 'text-nav-lembut'"
    >{{ label }}</span>
    <span
      class="font-semibold tabular-nums"
      :class="focal ? 'text-4xl font-bold text-di-nav-aktif md:text-5xl' : 'text-2xl text-white md:text-3xl'"
    >{{ formatNumber(value) }}</span>
    <span
      v-if="hint"
      class="text-sm max-md:hidden"
      :class="focal ? 'text-di-nav-aktif' : 'text-nav-lembut'"
    >{{ hint }}</span>
  </RouterLink>
</template>
