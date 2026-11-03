<script setup>
import { ref, useId, watch } from 'vue';
import ChevronDown from '@carbon/icons/es/chevron--down/20';
import AppIcon from './AppIcon';

// Satu kelompok yang bisa dilipat di halaman daftar berkelompok (Seleksi per kuota, Master Data per angkatan, …).
// Kepala adalah tombol penuh selebar kartu; isinya baru dipasang saat pertama kali dibuka lalu tetap terpasang
// (disembunyikan dengan v-show) supaya halaman, pilihan, dan posisi di dalam kelompok tidak hilang saat dilipat.
// `v-model:open` dipakai kelompok yang memuat isinya sendiri saat pertama dibuka.
const open = defineModel('open', { type: Boolean, default: false });
const id = useId();
const mounted = ref(open.value);
watch(open, (value) => { if (value) mounted.value = true; });
</script>

<template>
  <section :aria-labelledby="`${id}-judul`">
    <h3
      :id="`${id}-judul`"
      class="m-0"
    >
      <button
        type="button"
        class="flex w-full items-start gap-3 px-4 py-4 text-left font-normal hover:bg-permukaan-2 md:px-6"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-controls="mounted ? id : undefined"
        @click="open = !open"
      >
        <AppIcon
          :icon="ChevronDown"
          class="mt-0.5 shrink-0 text-teks-lembut transition-transform duration-150"
          :class="open ? '' : '-rotate-90'"
        />
        <span class="min-w-0 flex-1">
          <slot name="header" />
        </span>
      </button>
    </h3>
    <div
      v-if="mounted"
      v-show="open"
      :id="id"
      class="border-t border-garis"
    >
      <slot />
    </div>
  </section>
</template>
