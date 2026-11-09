<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import Close from '@carbon/icons/es/close/16';
import FilterIcon from '@carbon/icons/es/filter/16';
import Search from '@carbon/icons/es/search/20';
import AppIcon from './AppIcon';
import { buttonClasses } from './button-classes';

// Toolbar halaman daftar: pencarian selalu tampil dan berjalan sendiri saat berhenti mengetik, filter lain dilipat di balik
// tombol Filter supaya daftar langsung terlihat, dan filter yang aktif tampil sebagai chip yang bisa dihapus. Isi filter
// masuk lewat slot bawaan; tampilan atau aksi di ujung kanan lewat slot `end`.
const DEBOUNCE_MS = 350;
const props = defineProps({
  search: { type: String, default: '' },
  searchLabel: { type: String, required: true },
  active: { type: Array, default: () => [] },
});
const emit = defineEmits(['update:search', 'remove', 'clear']);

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
</script>

<template>
  <div class="border-b border-garis">
    <form
      role="search"
      class="flex flex-wrap items-center gap-2 px-4 py-3 md:px-6"
      @submit.prevent="commit"
    >
      <div class="relative min-w-0 flex-1 basis-56 max-md:min-w-36 max-md:basis-0">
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
          class="h-11 w-full rounded-full border border-garis-kuat bg-permukaan pl-10 pr-4 text-base text-teks transition-colors duration-150"
          @input="onInput"
        >
      </div>
      <button
        v-if="$slots.default"
        ref="filterButton"
        type="button"
        :class="buttonClasses('secondary')"
        :aria-expanded="panelOpen ? 'true' : 'false'"
        aria-controls="panel-filter"
        @click="panelOpen = !panelOpen"
      >
        <AppIcon :icon="FilterIcon" />
        Filter
        <span
          v-if="active.length"
          class="inline-flex size-5 items-center justify-center rounded-full bg-primer text-xs tabular-nums text-di-primer"
        >{{ active.length }}</span>
      </button>
      <slot name="end" />
    </form>
    <div
      v-if="$slots.default"
      v-show="panelOpen"
      id="panel-filter"
      class="grid gap-4 border-t border-garis px-4 py-4 sm:grid-cols-2 lg:grid-cols-4 md:px-6"
      @keydown.esc="closePanel"
    >
      <slot />
    </div>
    <div
      v-if="active.length"
      class="flex flex-wrap items-center gap-2 border-t border-garis px-4 py-2.5 md:px-6"
    >
      <span
        v-for="item in active"
        :key="item.key"
        class="inline-flex max-w-full items-center gap-1 rounded-full bg-primer-lembut py-0.5 pl-3 pr-1 text-sm text-teks"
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
        class="h-11 rounded-full px-2 text-sm font-semibold text-tautan hover:underline lg:h-8"
        @click="$emit('clear')"
      >
        Hapus semua
      </button>
    </div>
  </div>
</template>
