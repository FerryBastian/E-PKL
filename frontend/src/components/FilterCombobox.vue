<script setup>
import { computed, ref, watch } from 'vue';
import ChevronDown from '@carbon/icons/es/chevron--down/20';
import Close from '@carbon/icons/es/close/16';
import AppIcon from './AppIcon';

// Pilihan satu nilai untuk panel filter, bisa dicari dengan mengetik (pola combobox WCAG, seperti MultiCombobox).
// Dipakai untuk daftar panjang seperti divisi, sekolah, dan jurusan, yang sulit dicari di <select> biasa.
// Nilai '' berarti semua; opsi berupa [{ value, label, hint? }], value berupa string seperti query di alamat.
const props = defineProps({
  id: { type: String, required: true },
  options: { type: Array, required: true },
  // Kata benda untuk teks, mis. "divisi" menjadi "Semua divisi".
  noun: { type: String, required: true },
  disabled: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
});
const model = defineModel({ type: String, default: '' });

const input = ref(null);
const query = ref('');
const open = ref(false);
const active = ref(-1);
const listId = `${props.id}-daftar`;
const allLabel = computed(() => `Semua ${props.noun}`);
const selected = computed(() => props.options.find((o) => o.value === model.value) ?? null);
const normalize = (text) => text.toLowerCase().replace(/\s+/g, ' ').trim();
// Selama daftar terbuka isian berisi ketikan; saat tertutup berisi nama pilihan.
watch(selected, (value) => { if (!open.value) query.value = value?.label ?? ''; }, { immediate: true });
const rows = computed(() => {
  const needle = normalize(query.value === (selected.value?.label ?? '') ? '' : query.value);
  const matches = props.options.filter((o) => normalize(`${o.label} ${o.hint ?? ''}`).includes(needle));
  return needle ? matches : [{ value: '', label: allLabel.value }, ...matches];
});

function openList() {
  if (props.disabled) return;
  open.value = true;
  active.value = rows.value.findIndex((r) => r.value === model.value);
}
function close() {
  open.value = false;
  active.value = -1;
  query.value = selected.value?.label ?? '';
}
function choose(row) {
  model.value = row.value;
  open.value = false;
  query.value = row.value ? row.label : '';
  active.value = -1;
}
function clear() {
  choose({ value: '' });
  input.value?.focus();
}
function onKeydown(event) {
  const count = rows.value.length;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (!open.value) return openList();
    if (count) active.value = (active.value + 1) % count;
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (!open.value) return openList();
    if (count) active.value = active.value <= 0 ? count - 1 : active.value - 1;
  } else if (event.key === 'Enter' && open.value) {
    event.preventDefault();
    const row = rows.value[active.value >= 0 ? active.value : 0];
    if (row) choose(row);
  } else if (event.key === 'Escape' && open.value) {
    event.preventDefault();
    event.stopPropagation();
    close();
  }
  return undefined;
}
// Teks pilihan terpilih semua saat fokus, supaya ketikan baru menggantikan nama pilihan, bukan menyambungnya.
function onFocus(event) {
  openList();
  event.target.select();
}
function onInput() {
  open.value = true;
  active.value = 0;
}
// Daftar ditutup sedikit terlambat supaya klik pada pilihan sempat tercatat sebelum isian kehilangan fokus.
const closeLater = () => setTimeout(() => { if (open.value) close(); }, 150);
function toggle() {
  if (open.value) close();
  else openList();
  input.value?.focus();
}
</script>

<template>
  <div class="relative">
    <input
      :id="id"
      ref="input"
      v-model="query"
      type="text"
      autocomplete="off"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="listId"
      :aria-activedescendant="open && active >= 0 ? `${listId}-${active}` : undefined"
      :aria-describedby="describedBy"
      :disabled="disabled"
      :placeholder="allLabel"
      class="h-11 w-full rounded-md border bg-permukaan pl-3 text-base text-teks transition-colors duration-150 placeholder:text-teks disabled:bg-permukaan-2 disabled:placeholder:text-teks-samar"
      :class="[model ? 'border-tautan pr-20' : 'border-garis-kuat pr-11']"
      @input="onInput"
      @keydown="onKeydown"
      @focus="onFocus"
      @click="open || openList()"
      @blur="closeLater"
    >
    <button
      v-if="model && !disabled"
      type="button"
      class="absolute right-9 top-0 inline-flex size-11 items-center justify-center text-teks-lembut hover:text-teks"
      :aria-label="`Hapus pilihan ${noun}`"
      @mousedown.prevent
      @click="clear"
    >
      <AppIcon :icon="Close" />
    </button>
    <button
      type="button"
      tabindex="-1"
      class="absolute right-0 top-0 inline-flex size-11 items-center justify-center text-teks-lembut disabled:text-teks-samar"
      :disabled="disabled"
      :aria-label="open ? `Tutup daftar ${noun}` : `Tampilkan daftar ${noun}`"
      @mousedown.prevent="toggle"
    >
      <AppIcon
        :icon="ChevronDown"
        class="transition-transform duration-150"
        :class="{ 'rotate-180': open }"
      />
    </button>

    <ul
      v-show="open"
      :id="listId"
      role="listbox"
      :aria-label="`Daftar ${noun}`"
      class="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-md border border-garis bg-permukaan py-1 shadow-lg"
    >
      <li
        v-if="!rows.length"
        role="presentation"
        class="px-3 py-2.5 text-sm text-teks-lembut"
      >
        Tidak ada {{ noun }} yang cocok dengan "{{ query.trim() }}".
      </li>
      <li
        v-for="(row, i) in rows"
        :id="`${listId}-${i}`"
        :key="row.value || 'semua'"
        role="option"
        :aria-selected="row.value === model ? 'true' : 'false'"
        class="flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2.5 text-base"
        :class="[i === active ? 'bg-primer-lembut' : 'hover:bg-permukaan-2', row.value === model ? 'font-semibold text-tautan' : 'text-teks', !row.value ? 'border-b border-garis' : '']"
        @mousedown.prevent="choose(row)"
      >
        <span class="min-w-0">{{ row.label }}</span>
        <span
          v-if="row.hint"
          class="shrink-0 text-sm font-normal text-teks-lembut"
        >{{ row.hint }}</span>
      </li>
    </ul>
  </div>
</template>
