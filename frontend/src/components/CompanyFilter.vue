<script setup>
import { useId } from 'vue';
import { formatNumber } from '../lib/format';

// Pilihan perusahaan di atas daftar lowongan (docs/multi-perusahaan.md), meniru cara portal rekrutmen grup menyaring
// lowongan: pengunjung memilih perusahaannya, bukan membuka menu. Semua tombol bergaya sama (2026-11-15: warna perusahaan
// dilepas dari portal publik); perusahaan dibedakan lewat namanya, yaitu nama lengkap sejak 2026-11-19 (permintaan klien).
const props = defineProps({
  // [{ kode, nama, count }]; count boleh null bila jumlahnya belum diketahui.
  companies: { type: Array, required: true },
  total: { type: Number, default: null },
  modelValue: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);
const labelId = useId();
const choose = (kode) => { if (kode !== props.modelValue) emit('update:modelValue', kode); };
const hasCount = (count) => count !== null && count !== undefined;
const options = () => [{ kode: '', nama: 'Semua', count: props.total }, ...props.companies];
</script>

<template>
  <!-- Tombol terpisah yang boleh turun baris (2026-11-19): nama lengkap perusahaan tidak muat dalam satu segmen di HP.
       Kata "program PKL" hanya untuk pembaca layar; label "Perusahaan" juga hanya untuk pembaca layar karena isi tombolnya
       sudah menjelaskan diri. Pilihan aktif berbingkai `tautan` (isi biru di atas abu hanya 2.2:1). -->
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
      class="flex flex-wrap gap-2"
    >
      <button
        v-for="c in options()"
        :key="c.kode || 'semua'"
        type="button"
        :aria-pressed="modelValue === c.kode ? 'true' : 'false'"
        class="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-left text-sm font-semibold transition-colors duration-150 max-md:px-3"
        :class="modelValue === c.kode ? 'border-tautan bg-primer text-di-primer' : 'border-garis-kuat bg-permukaan-2 text-teks-lembut hover:text-teks'"
        @click="choose(c.kode)"
      >
        {{ c.nama }}
        <span
          v-if="hasCount(c.count)"
          class="font-normal tabular-nums"
          :class="modelValue === c.kode ? '' : 'text-teks-samar'"
        >{{ formatNumber(c.count) }}<span class="sr-only"> program PKL</span></span>
      </button>
    </div>
  </div>
</template>
