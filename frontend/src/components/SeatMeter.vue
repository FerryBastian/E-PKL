<script setup>
import { computed } from 'vue';

// Satu kotak per kursi; kotak terisi berarti kursi masih tersedia. Di atas 12 kursi dipakai satu batang supaya tetap terbaca.
const props = defineProps({
  sisa: { type: Number, required: true },
  jumlah: { type: Number, required: true },
  onNav: { type: Boolean, default: false },
});
const segmented = computed(() => props.jumlah <= 12);
const filled = props.onNav ? 'bg-aksen-nav' : 'bg-primer';
const empty = props.onNav ? 'ring-1 ring-inset ring-nav-lembut' : 'ring-1 ring-inset ring-garis-kuat';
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
        class="h-2 flex-1 rounded-sm"
        :class="i <= sisa ? filled : empty"
      />
    </template>
    <span
      v-else
      class="relative h-2 flex-1 overflow-hidden rounded-sm"
      :class="empty"
    >
      <span
        class="absolute inset-y-0 left-0"
        :class="filled"
        :style="{ width: `${(sisa / jumlah) * 100}%` }"
      />
    </span>
  </div>
</template>
