<script setup>
import { computed } from 'vue';

// Satu kotak per kursi; kotak berwarna berarti kursi sudah terisi peserta, kotak kosong berarti masih tersedia (lowongan
// baru tampil kosong, makin penuh makin berwarna). Di atas 12 kursi dipakai satu batang supaya tetap terbaca.
const props = defineProps({
  sisa: { type: Number, required: true },
  jumlah: { type: Number, required: true },
  onNav: { type: Boolean, default: false },
});
const segmented = computed(() => props.jumlah <= 12);
const taken = computed(() => Math.max(0, props.jumlah - props.sisa));
const filled = props.onNav ? 'bg-aksen-nav' : 'bg-tautan';
// Di atas nav kursi kosong berupa jalur redup, bukan garis tepi, supaya meter tetap tenang di panel gelap.
const empty = props.onNav ? 'bg-nav-lembut/25' : 'ring-1 ring-inset ring-garis-kuat';
const height = props.onNav ? 'h-1.5' : 'h-2';
</script>

<template>
  <div
    class="flex gap-1"
    aria-hidden="true"
  >
    <template v-if="segmented">
      <span
        v-for="i in jumlah"
        :key="i"
        class="flex-1 rounded-sm"
        :class="[height, i <= taken ? filled : empty]"
      />
    </template>
    <span
      v-else
      class="relative flex-1 overflow-hidden rounded-sm"
      :class="[height, empty]"
    >
      <span
        class="absolute inset-y-0 left-0"
        :class="filled"
        :style="{ width: `${(taken / jumlah) * 100}%` }"
      />
    </span>
  </div>
</template>
