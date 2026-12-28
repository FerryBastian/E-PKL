<script setup>
import { formatNumber } from '../lib/format';

// Jejak Tahap versi hitungan (DESIGN.md bagian 2 dan 5): berapa orang berada di tiap tahap alur, dari pelamar sampai
// peserta aktif. Penanda terisi bila ada yang berada di tahap itu, kosong bila tidak ada. Tiap tahap menaut ke daftarnya.
// Mendatar di layar ≥768px, menurun di HP. `steps`: { key, label, total, unit, hint?, to }.
defineProps({
  steps: { type: Array, required: true },
  label: { type: String, default: 'Jumlah orang per tahap' },
});
</script>

<template>
  <ol
    :aria-label="label"
    class="flex flex-col md:grid md:auto-cols-fr md:grid-flow-col"
  >
    <li
      v-for="(step, i) in steps"
      :key="step.key"
      class="relative flex pb-5 last:pb-0 md:pb-0 md:pr-4"
    >
      <span
        v-if="i < steps.length - 1"
        aria-hidden="true"
        class="absolute left-[0.6875rem] top-7 h-[calc(100%-1.75rem)] w-px bg-garis-kuat md:left-7 md:right-0 md:top-[0.6875rem] md:h-px md:w-auto"
      />
      <RouterLink
        :to="step.to"
        class="group flex w-full items-start gap-3 max-md:min-h-11 md:flex-col md:gap-3"
      >
        <span
          class="relative z-10 size-6 shrink-0 rounded-full border-2"
          :class="step.total ? 'border-tautan bg-primer' : 'border-garis-kuat bg-permukaan'"
          aria-hidden="true"
        />
        <span
          class="text-3xl font-bold leading-none tabular-nums max-md:order-last max-md:ml-auto"
          :class="step.total ? 'text-teks' : 'text-teks-samar'"
        >{{ formatNumber(step.total) }}</span>
        <span class="min-w-0 max-md:flex-1">
          <span class="block text-sm font-semibold text-teks group-hover:underline">{{ step.label }}</span>
          <span class="block text-sm text-teks-lembut">{{ step.unit }}<template v-if="step.hint">, {{ step.hint }}</template></span>
        </span>
      </RouterLink>
    </li>
  </ol>
</template>
