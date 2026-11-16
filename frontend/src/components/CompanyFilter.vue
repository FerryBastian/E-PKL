<script setup>
import { useId } from 'vue';
import { formatNumber } from '../lib/format';

// Pilihan perusahaan di atas daftar lowongan (docs/multi-perusahaan.md), meniru cara portal rekrutmen grup menyaring
// lowongan: pengunjung memilih perusahaannya, bukan membuka menu. Semua tombol bergaya sama (2026-11-15: warna perusahaan
// dilepas dari portal publik); perusahaan dibedakan lewat namanya.
const props = defineProps({
  // [{ kode, namaSingkat, count }]; count boleh null bila jumlahnya belum diketahui.
  companies: { type: Array, required: true },
  total: { type: Number, default: null },
  modelValue: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);
const labelId = useId();
const choose = (kode) => { if (kode !== props.modelValue) emit('update:modelValue', kode); };
const hasCount = (count) => count !== null && count !== undefined;
const options = () => [{ kode: '', namaSingkat: 'Semua', count: props.total }, ...props.companies];
</script>

<template>
  <!-- Segmen ringkas yang sebaris dengan filter lain (redesain 2026-11-15): nama perusahaan dan jumlah lowongannya. Kata
       "program PKL" hanya untuk pembaca layar, supaya segmen tetap pendek; label "Perusahaan" juga hanya untuk pembaca layar
       karena isi tombolnya sudah menjelaskan diri. Pilihan aktif berbingkai `tautan` (isi biru di atas abu hanya 2.2:1). -->
  <div>
    <p
      :id="labelId"
      class="sr-only"
    >
      Perusahaan
    </p>
    <div
      role="group"
      :aria-labelledby="labelId"
      class="inline-flex max-w-full overflow-x-auto rounded-full border border-garis-kuat bg-permukaan-2 max-md:flex max-md:w-full"
    >
      <button
        v-for="c in options()"
        :key="c.kode || 'semua'"
        type="button"
        :aria-pressed="modelValue === c.kode ? 'true' : 'false'"
        class="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors duration-150 max-md:flex-1"
        :class="modelValue === c.kode ? 'bg-primer text-di-primer ring-1 ring-inset ring-tautan' : 'text-teks-lembut hover:text-teks'"
        @click="choose(c.kode)"
      >
        {{ c.namaSingkat }}
        <span
          v-if="hasCount(c.count)"
          class="font-normal tabular-nums"
          :class="modelValue === c.kode ? '' : 'text-teks-samar'"
        >{{ formatNumber(c.count) }}<span class="sr-only"> program PKL</span></span>
      </button>
    </div>
  </div>
</template>
