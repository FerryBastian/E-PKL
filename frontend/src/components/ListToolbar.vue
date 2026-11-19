<script setup>
import { computed, onBeforeUnmount, ref, useSlots, watch } from 'vue';
import Close from '@carbon/icons/es/close/16';
import FilterIcon from '@carbon/icons/es/filter/16';
import Search from '@carbon/icons/es/search/20';
import { formatNumber } from '../lib/format';
import AppIcon from './AppIcon';
import { buttonClasses } from './button-classes';

// Toolbar halaman daftar (riset 2026-11-10: GitLab Pajamas Filtering, PatternFly Filters, Atlassian page header):
// - satu baris: pencarian berlebar terbatas (berjalan sendiri saat berhenti mengetik), filter utama yang menampilkan
//   nilainya sendiri (slot `inline`), tombol Filter untuk sisanya (slot bawaan, dilipat), jumlah hasil di kanan, lalu
//   kontrol tampilan di ujung (slot `end`);
// - chip hanya untuk filter yang tersembunyi di panel. Filter utama tidak dibuatkan chip karena isiannya sudah
//   menunjukkan nilainya (PatternFly); `inlineKeys` menyebut kuncinya;
// - di bawah 768px filter utama ikut dilipat ke panel Filter supaya daftar tidak terdorong ke bawah.
const DEBOUNCE_MS = 350;
const props = defineProps({
  search: { type: String, default: '' },
  searchLabel: { type: String, required: true },
  active: { type: Array, default: () => [] },
  // Kunci filter utama di slot `inline`; tidak dibuatkan chip di layar lebar.
  inlineKeys: { type: Array, default: () => [] },
  // Jumlah hasil, mis. 41 dengan noun "peserta". null = tidak ditampilkan (mis. masih memuat).
  total: { type: Number, default: null },
  noun: { type: String, default: '' },
});
const emit = defineEmits(['update:search', 'remove', 'clear']);
const slots = useSlots();

const chips = computed(() => props.active.filter((item) => !props.inlineKeys.includes(item.key)));
const hasPanel = computed(() => Boolean(slots.default));
const hasInline = computed(() => Boolean(slots.inline));

const text = ref(props.search);
const panelOpen = ref(false);
const filterButton = ref(null);
let timer = null;

function commit() {
  clearTimeout(timer);
  const value = text.value.trim();
  if (value !== props.search) emit('update:search', value);
}
function onInput() {
  clearTimeout(timer);
  timer = setTimeout(commit, DEBOUNCE_MS);
}
watch(() => props.search, (value) => {
  if (value !== text.value.trim()) text.value = value;
});
onBeforeUnmount(() => clearTimeout(timer));

function closePanel() {
  panelOpen.value = false;
  filterButton.value?.focus();
}
const badge = 'inline-flex size-5 items-center justify-center rounded-full bg-primer text-xs tabular-nums text-di-primer';
</script>

<template>
  <div class="border-b border-garis">
    <form
      role="search"
      class="flex flex-wrap items-center gap-2 px-4 py-2.5 md:px-6"
      @submit.prevent="commit"
    >
      <!-- Lebar terbatas supaya cari, filter utama, Filter, jumlah, dan aksi muat satu baris di 1366px; di HP satu baris
           penuh, tombol di baris berikutnya. -->
      <!-- Lebar cukup untuk keterangan pencarian terpanjang ("Cari nama, kode peserta, atau NISN"); sisanya berakhir titik-titik
           (audit 2026-11-19). -->
      <div class="relative min-w-0 basis-full md:w-72 md:basis-auto 2xl:w-80">
        <label
          for="cari-daftar"
          class="sr-only"
        >{{ searchLabel }}</label>
        <AppIcon
          :icon="Search"
          class="pointer-events-none absolute left-3 top-3 text-teks-samar"
        />
        <input
          id="cari-daftar"
          v-model="text"
          type="search"
          :placeholder="searchLabel"
          class="h-11 w-full text-ellipsis rounded-full border border-garis-kuat bg-permukaan pl-10 pr-4 text-base text-teks transition-colors duration-150"
          @input="onInput"
        >
      </div>
      <!-- Filter utama mulai 768px; di bawahnya ada di panel Filter. -->
      <div
        v-if="hasInline"
        class="contents max-md:hidden [&>*]:w-auto [&>*]:min-w-44 [&_input]:w-44 2xl:[&_input]:w-56"
      >
        <slot name="inline" />
      </div>
      <!-- Tombol Filter: di layar lebar hanya bila ada filter di panel; di HP juga membawa filter utama. -->
      <button
        v-if="hasPanel || hasInline"
        ref="filterButton"
        type="button"
        :class="[buttonClasses('secondary'), !hasPanel && 'md:hidden']"
        :aria-expanded="panelOpen ? 'true' : 'false'"
        aria-controls="panel-filter"
        @click="panelOpen = !panelOpen"
      >
        <AppIcon :icon="FilterIcon" />
        Filter
        <span
          v-if="chips.length"
          :class="[badge, 'max-md:hidden']"
        >{{ chips.length }}</span>
        <span
          v-if="active.length"
          :class="[badge, 'md:hidden']"
        >{{ active.length }}</span>
      </button>
      <p
        v-if="total !== null"
        class="ml-auto shrink-0 px-1 text-sm tabular-nums text-teks-lembut max-md:hidden"
        aria-live="polite"
      >
        <span class="font-semibold text-teks">{{ formatNumber(total) }}</span> {{ noun }}
      </p>
      <slot name="end" />
      <!-- Aksi halaman dari PageIntro (mis. Tambah sekolah, Unduh Excel) dipindah ke sini, ujung kanan toolbar. -->
      <div
        id="aksi-daftar"
        class="contents"
      />
    </form>
    <div
      v-if="hasPanel || hasInline"
      v-show="panelOpen"
      id="panel-filter"
      class="grid gap-4 border-t border-garis bg-permukaan-2/40 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4 md:px-6"
      @keydown.esc="closePanel"
    >
      <div
        v-if="hasInline"
        class="contents md:hidden"
      >
        <slot name="inline" />
      </div>
      <slot />
    </div>
    <!-- Chip filter dari panel (di HP semua filter), lalu Hapus filter; hilang bila tidak ada filter panel. -->
    <div
      v-if="active.length"
      class="flex flex-wrap items-center gap-2 border-t border-garis px-4 py-2.5 md:px-6"
      :class="{ 'md:hidden': !chips.length }"
    >
      <span
        v-for="item in active"
        :key="item.key"
        class="inline-flex max-w-full items-center gap-1 rounded-full bg-primer-lembut py-0.5 pl-3 pr-1 text-sm text-teks"
        :class="{ 'md:hidden': inlineKeys.includes(item.key) }"
      >
        <span class="truncate">{{ item.label }}</span>
        <button
          type="button"
          class="-my-2 -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-permukaan lg:my-0 lg:mr-0 lg:size-7"
          :aria-label="`Hapus filter ${item.label}`"
          @click="$emit('remove', item.key)"
        >
          <AppIcon :icon="Close" />
        </button>
      </span>
      <button
        type="button"
        :class="buttonClasses('text', { compact: true })"
        @click="$emit('clear')"
      >
        Hapus filter
      </button>
    </div>
    <!-- Jumlah hasil di HP (di layar lebar ada di kanan baris pencarian). -->
    <p
      v-if="total !== null"
      class="border-t border-garis px-4 py-2 text-sm tabular-nums text-teks-lembut md:hidden"
      aria-live="polite"
    >
      <span class="font-semibold text-teks">{{ formatNumber(total) }}</span> {{ noun }}
    </p>
  </div>
</template>
