<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import Add from '@carbon/icons/es/add/16';
import ChevronDown from '@carbon/icons/es/chevron--down/20';
import Close from '@carbon/icons/es/close/16';
import AppIcon from './AppIcon';

// Pilih-banyak dari daftar sambil mengetik, dan bisa menambah nilai baru yang belum ada (pola combobox WCAG, sama
// dengan saran nama instansi). Nilai berupa [{ id, name }]; id null berarti nilai baru yang disimpan server saat form
// dikirim. Pilihan tampil sebagai chip; Backspace di isian kosong menghapus chip terakhir.
const props = defineProps({
  id: { type: String, required: true },
  options: { type: Array, required: true },
  // Kata benda untuk teks bantuan, mis. "jurusan".
  noun: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
});
const model = defineModel({ type: Array, default: () => [] });

const input = ref(null);
const list = ref(null);
const query = ref('');
const open = ref(false);
const active = ref(-1);
const announcement = ref('');
const listId = `${props.id}-daftar`;

const key = (name) => name.trim().replace(/\s+/g, ' ').toLowerCase();
const typed = computed(() => query.value.trim().replace(/\s+/g, ' '));
const chosen = computed(() => new Set(model.value.map((item) => key(item.name))));

// Nilai yang sudah dipilih tidak ditawarkan lagi. Ketikan yang persis sama dengan nilai di daftar memakai nilai itu,
// jadi "Tambah" hanya muncul untuk nama yang benar-benar baru.
const matches = computed(() => {
  const needle = key(query.value);
  return props.options.filter((option) => !chosen.value.has(key(option.name)) && key(option.name).includes(needle));
});
const canCreate = computed(() => typed.value.length >= 2
  && !chosen.value.has(key(typed.value))
  && !props.options.some((option) => key(option.name) === key(typed.value)));
const rows = computed(() => [
  ...matches.value.map((option) => ({ ...option, create: false })),
  ...(canCreate.value ? [{ id: null, name: typed.value, create: true }] : []),
]);

function select(row) {
  model.value = [...model.value, { id: row.id, name: row.name }];
  announcement.value = row.create ? `${row.name} ditambahkan sebagai ${props.noun} baru.` : `${row.name} dipilih.`;
  query.value = '';
  active.value = -1;
  input.value?.focus();
}

function remove(index) {
  const [removed] = model.value.slice(index, index + 1);
  model.value = model.value.filter((_, i) => i !== index);
  announcement.value = `${removed.name} dihapus.`;
  input.value?.focus();
}

function onKeydown(event) {
  const count = rows.value.length;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    open.value = true;
    if (count) active.value = (active.value + 1) % count;
  } else if (event.key === 'ArrowUp' && count) {
    event.preventDefault();
    open.value = true;
    active.value = active.value <= 0 ? count - 1 : active.value - 1;
  } else if (event.key === 'Enter' && open.value && (active.value >= 0 || typed.value)) {
    // Enter tanpa sorotan memilih nilai yang persis sama dengan ketikan, atau menambahkannya sebagai nilai baru.
    event.preventDefault();
    const exact = rows.value.find((row) => key(row.name) === key(typed.value));
    const row = active.value >= 0 ? rows.value[active.value] : exact;
    if (row) select(row);
  } else if (event.key === 'Escape' && open.value) {
    event.preventDefault();
    open.value = false;
  } else if (event.key === 'Backspace' && !query.value && model.value.length) {
    remove(model.value.length - 1);
  }
}
function onInput() {
  open.value = true;
  active.value = -1;
}
// Di dalam dialog yang bisa digulir, daftar yang baru dibuka digeser ke dalam pandangan supaya tidak tertutup kaki dialog.
watch(open, async (value) => {
  if (!value) return;
  await nextTick();
  list.value?.scrollIntoView?.({ block: 'nearest' });
});
// Daftar ditutup sedikit terlambat supaya klik pada pilihan sempat tercatat sebelum isian kehilangan fokus.
const closeLater = () => setTimeout(() => { open.value = false; }, 150);
function toggle() {
  open.value = !open.value;
  input.value?.focus();
}
</script>

<template>
  <div class="relative">
    <div
      class="flex min-h-11 w-full cursor-text flex-wrap items-center gap-1.5 rounded-md border bg-permukaan py-1 pl-1.5 pr-11 transition-colors duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primer"
      :class="invalid ? 'border-bahaya' : 'border-garis-kuat'"
      @click.self="input?.focus()"
    >
      <span
        v-for="(item, i) in model"
        :key="item.id ?? `baru-${item.name}`"
        class="inline-flex h-8 max-w-full items-center gap-1 rounded bg-primer-lembut pl-2.5 text-sm text-teks ring-1 ring-inset ring-primer/30"
      >
        <span class="truncate">{{ item.name }}</span>
        <span
          v-if="!item.id"
          class="shrink-0 text-xs text-teks-lembut"
        >(baru)</span>
        <button
          type="button"
          class="inline-flex size-8 shrink-0 items-center justify-center rounded text-teks-lembut hover:bg-permukaan-2 hover:text-teks focus-visible:outline-offset-0"
          :aria-label="`Hapus ${item.name}`"
          @click="remove(i)"
        >
          <AppIcon :icon="Close" />
        </button>
      </span>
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
        :aria-invalid="invalid ? 'true' : undefined"
        :aria-describedby="describedBy"
        :placeholder="model.length ? '' : `Ketik atau pilih ${noun}`"
        class="h-8 min-w-32 flex-1 bg-transparent px-1.5 text-base text-teks placeholder:text-teks-samar focus-visible:outline-none"
        @input="onInput"
        @keydown="onKeydown"
        @focus="open = true"
        @blur="closeLater"
      >
    </div>
    <button
      type="button"
      tabindex="-1"
      class="absolute right-0 top-0 inline-flex size-11 items-center justify-center text-teks-lembut"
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
      ref="list"
      role="listbox"
      :aria-label="`Daftar ${noun}`"
      class="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-md border border-garis bg-permukaan py-1 shadow-lg"
    >
      <li
        v-if="!rows.length"
        role="presentation"
        class="px-3 py-2.5 text-sm text-teks-lembut"
      >
        {{ typed.length === 1 ? `Ketik minimal 2 huruf untuk menambah ${noun} baru.` : typed ? `${typed} sudah dipilih.` : `Semua ${noun} di daftar sudah dipilih. Ketik nama untuk menambah ${noun} baru.` }}
      </li>
      <li
        v-for="(row, i) in rows"
        :id="`${listId}-${i}`"
        :key="row.create ? 'tambah' : row.id"
        role="option"
        :aria-selected="i === active ? 'true' : 'false'"
        class="flex cursor-pointer items-center gap-2 px-3 py-2.5 text-base"
        :class="[i === active ? 'bg-primer-lembut' : 'hover:bg-permukaan-2', row.create ? 'text-primer' : 'text-teks', row.create && i > 0 ? 'border-t border-garis' : '']"
        @mousedown.prevent="select(row)"
      >
        <template v-if="row.create">
          <AppIcon
            :icon="Add"
            class="shrink-0"
          />
          <span>Tambah <strong class="font-semibold">{{ row.name }}</strong> sebagai {{ noun }} baru</span>
        </template>
        <template v-else>
          {{ row.name }}
        </template>
      </li>
    </ul>
    <p
      class="sr-only"
      aria-live="polite"
    >
      {{ announcement }}
    </p>
  </div>
</template>
