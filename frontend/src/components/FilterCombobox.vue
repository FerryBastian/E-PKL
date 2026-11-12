<script setup>
import { computed, ref, watch } from 'vue';
import ChevronDown from '@carbon/icons/es/chevron--down/20';
import Close from '@carbon/icons/es/close/16';
import Search from '@carbon/icons/es/search/20';
import AppIcon from './AppIcon';

// Pilihan satu nilai untuk panel filter, bisa dicari dengan mengetik (pola combobox WCAG, seperti MultiCombobox).
// Dipakai untuk daftar panjang seperti divisi, sekolah, dan jurusan, yang sulit dicari di <select> biasa.
// Nilai '' berarti semua; opsi berupa [{ value, label, hint? }], value berupa string seperti query di alamat.
// Dengan `allOption` false komponen ini menjadi isian pilih satu yang wajib (mis. peserta di laporan nurturing): tanpa
// baris Semua, nilai kosongnya null, dan ketikan dikirim lewat event `search` bila daftarnya dicari di server.
const props = defineProps({
  id: { type: String, required: true },
  options: { type: Array, required: true },
  // Kata benda untuk teks, mis. "divisi" menjadi "Semua divisi".
  noun: { type: String, required: true },
  disabled: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
  allOption: { type: Boolean, default: true },
  placeholder: { type: String, default: '' },
  invalid: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  // Teks daftar kosong tanpa ketikan, mis. "Belum ada peserta Aktif".
  emptyText: { type: String, default: '' },
  // Daftar baru muncul setelah huruf pertama diketik, bukan saat isian ditekan (permintaan pengguna 2026-11-12, isian
  // Peserta rolling dan nurturing): isian tampil sebagai kolom cari tanpa panah dropdown.
  typeToSearch: { type: Boolean, default: false },
});
const emit = defineEmits(['search']);
const model = defineModel({ type: [String, Number], default: '' });
const empty = computed(() => (props.allOption ? '' : null));

const input = ref(null);
const query = ref('');
const open = ref(false);
const active = ref(-1);
const listId = `${props.id}-daftar`;
const allLabel = computed(() => `Semua ${props.noun}`);
// Pilihan diingat sendiri karena opsi dari pencarian server bisa berganti dan tidak lagi memuat pilihan itu.
const remembered = ref(null);
watch(() => props.options.find((o) => o.value === model.value), (row) => { if (row) remembered.value = row; }, { immediate: true });
const selected = computed(() => {
  if (model.value === '' || model.value === null) return null;
  return props.options.find((o) => o.value === model.value) ?? (remembered.value?.value === model.value ? remembered.value : null);
});
const normalize = (text) => text.toLowerCase().replace(/\s+/g, ' ').trim();
// Setiap kata ketikan harus ada, urutannya bebas: "ida jaya" menemukan "Ida Bagus Made Jaya".
const matchesAll = (text, needle) => needle.split(' ').every((word) => text.includes(word));
// Selama daftar terbuka isian berisi ketikan; saat tertutup berisi nama pilihan.
watch(selected, (value) => { if (!open.value) query.value = value?.label ?? ''; }, { immediate: true });
// Ketikan yang masih sama dengan nama pilihan dianggap belum mencari.
const typed = computed(() => normalize(query.value === (selected.value?.label ?? '') ? '' : query.value));
const rows = computed(() => {
  const needle = typed.value;
  const matches = props.options.filter((o) => matchesAll(normalize(`${o.label} ${o.hint ?? ''}`), needle));
  return needle || !props.allOption ? matches : [{ value: '', label: allLabel.value }, ...matches];
});

function openList() {
  if (props.disabled || (props.typeToSearch && !typed.value)) return;
  open.value = true;
  active.value = rows.value.findIndex((r) => r.value === model.value);
}
// Pencarian di server dikembalikan ke daftar lengkap saat ketikan dibuang.
let searched = '';
function sendSearch(text) {
  if (text === searched) return;
  searched = text;
  emit('search', text);
}
function close() {
  open.value = false;
  active.value = -1;
  query.value = selected.value?.label ?? '';
  sendSearch('');
}
function choose(row) {
  model.value = row.value;
  remembered.value = row.value === empty.value ? null : row;
  open.value = false;
  query.value = row.value === empty.value ? '' : row.label;
  active.value = -1;
  sendSearch('');
}
function clear() {
  choose({ value: empty.value });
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
  open.value = !props.typeToSearch || Boolean(typed.value);
  active.value = 0;
  sendSearch(query.value.trim());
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
    <AppIcon
      v-if="typeToSearch"
      :icon="Search"
      class="pointer-events-none absolute left-3 top-3 text-teks-lembut"
    />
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
      :aria-invalid="invalid ? 'true' : undefined"
      :placeholder="placeholder || allLabel"
      class="h-11 w-full rounded-md border bg-permukaan text-base text-teks transition-colors duration-150 disabled:bg-permukaan-2 disabled:placeholder:text-teks-samar aria-invalid:border-bahaya"
      :class="[typeToSearch ? (selected ? 'pl-10 pr-11' : 'pl-10 pr-3') : (selected ? 'pl-3 pr-20' : 'pl-3 pr-11'), selected && allOption ? 'border-tautan' : 'border-garis-kuat', allOption ? 'placeholder:text-teks' : 'placeholder:text-teks-lembut']"
      @input="onInput"
      @keydown="onKeydown"
      @focus="onFocus"
      @click="open || openList()"
      @blur="closeLater"
    >
    <button
      v-if="selected && !disabled"
      type="button"
      class="absolute top-0 inline-flex size-11 items-center justify-center text-teks-lembut hover:text-teks"
      :class="typeToSearch ? 'right-0' : 'right-9'"
      :aria-label="`Hapus pilihan ${noun}`"
      @mousedown.prevent
      @click="clear"
    >
      <AppIcon :icon="Close" />
    </button>
    <button
      v-if="!typeToSearch"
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
        v-if="loading && !rows.length"
        role="presentation"
        class="px-3 py-2.5 text-sm text-teks-lembut"
      >
        Memuat {{ noun }}…
      </li>
      <li
        v-else-if="!rows.length"
        role="presentation"
        class="px-3 py-2.5 text-sm text-teks-lembut"
      >
        <template v-if="query.trim() && query !== (selected?.label ?? '')">
          Tidak ada {{ noun }} yang cocok dengan "{{ query.trim() }}".
        </template>
        <template v-else>
          {{ emptyText || `Tidak ada ${noun}.` }}
        </template>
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
