<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import TextInput from './TextInput.vue';

// Isian nama instansi dengan saran dari sumber data (pola yang sama dengan Identitas instansi). Setelah 3 huruf muncul
// daftar nama; memilih saran mengirim `pick` berisi datanya (alamat, kota, provinsi, jenis). Nama di luar daftar tetap
// bisa dipakai. `search(q)` mengembalikan { items }; tanpa `search` isian ini hanya kotak teks biasa.
const props = defineProps({
  id: { type: String, required: true },
  search: { type: Function, default: null },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
  label: { type: String, default: 'Saran nama' },
});
const emit = defineEmits(['pick']);
const name = defineModel({ type: String, default: '' });

const suggestions = ref({ state: 'idle', items: [] });
const listOpen = ref(false);
const active = ref(-1);
const picked = ref(null);
let timer = null;
let latest = 0;

function searchNames() {
  clearTimeout(timer);
  const q = name.value.trim();
  if (!props.search || q.length < 3 || q === picked.value?.name) {
    suggestions.value = { state: 'idle', items: [] };
    return;
  }
  // Ditunda sebentar supaya sumber data (berbayar) tidak dipanggil setiap ketukan.
  timer = setTimeout(async () => {
    const ticket = ++latest;
    suggestions.value = { state: 'loading', items: [] };
    try {
      const { items } = await props.search(q);
      if (ticket === latest) suggestions.value = { state: 'ready', items };
    } catch {
      if (ticket === latest) suggestions.value = { state: 'error', items: [] };
    }
    active.value = -1;
  }, 350);
}
watch(name, () => {
  if (picked.value && name.value !== picked.value.name) {
    picked.value = null;
    emit('pick', null);
  }
  listOpen.value = true;
  searchNames();
});
onBeforeUnmount(() => clearTimeout(timer));

const listId = computed(() => `${props.id}-saran`);
const showList = computed(() => listOpen.value && suggestions.value.state !== 'idle');
function choose(item) {
  picked.value = item;
  name.value = item.name;
  listOpen.value = false;
  emit('pick', item);
}
function onKey(event) {
  const { items } = suggestions.value;
  if (event.key === 'ArrowDown' && items.length) {
    event.preventDefault();
    listOpen.value = true;
    active.value = (active.value + 1) % items.length;
  } else if (event.key === 'ArrowUp' && items.length) {
    event.preventDefault();
    active.value = active.value <= 0 ? items.length - 1 : active.value - 1;
  } else if (event.key === 'Enter' && showList.value && active.value >= 0) {
    event.preventDefault();
    choose(items[active.value]);
  } else if (event.key === 'Escape' && showList.value) {
    event.preventDefault();
    listOpen.value = false;
  }
}
// Ditutup sedikit terlambat supaya klik pada saran sempat tercatat sebelum isian kehilangan fokus.
const closeLater = () => setTimeout(() => { listOpen.value = false; }, 150);
</script>

<template>
  <div class="relative">
    <TextInput
      :id="id"
      v-model="name"
      autocomplete="off"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="showList ? 'true' : 'false'"
      :aria-controls="listId"
      :aria-activedescendant="showList && active >= 0 ? `${listId}-${active}` : undefined"
      :invalid="invalid"
      :described-by="describedBy"
      @keydown="onKey"
      @focus="listOpen = true"
      @blur="closeLater"
    />
    <ul
      v-show="showList"
      :id="listId"
      role="listbox"
      :aria-label="label"
      class="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-garis bg-permukaan py-1 shadow-lg"
    >
      <li
        v-if="suggestions.state === 'loading'"
        class="px-3 py-2 text-sm text-teks-lembut"
        role="presentation"
      >
        Mencari…
      </li>
      <li
        v-else-if="suggestions.state === 'error' || !suggestions.items.length"
        class="px-3 py-2 text-sm text-teks-lembut"
        role="presentation"
      >
        {{ suggestions.state === 'error' ? 'Saran sedang tidak tersedia. Lanjutkan mengetik nama lengkapnya.' : 'Tidak ada di daftar. Lanjutkan mengetik nama lengkapnya.' }}
      </li>
      <li
        v-for="(item, i) in suggestions.items"
        :id="`${listId}-${i}`"
        :key="item.id"
        role="option"
        :aria-selected="i === active ? 'true' : 'false'"
        class="cursor-pointer px-3 py-2.5 text-base text-teks"
        :class="i === active ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
        @mousedown.prevent="choose(item)"
      >
        {{ item.name }}
        <span
          v-if="item.city"
          class="block text-sm text-teks-lembut"
        >{{ item.city }}</span>
      </li>
    </ul>
  </div>
</template>
