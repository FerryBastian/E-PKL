<script setup>
import { computed, nextTick } from 'vue';
import Add from '@carbon/icons/es/add/16';
import ArrowDown from '@carbon/icons/es/arrow--down/16';
import ArrowUp from '@carbon/icons/es/arrow--up/16';
import TrashCan from '@carbon/icons/es/trash-can/16';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import TextInput from '../../components/TextInput.vue';

// Daftar kompetensi penilaian yang bisa ditambah, diubah, diurutkan, dan dihapus per baris (permintaan pengguna 2026-11-10,
// menggantikan isian satu baris per kompetensi). Urutan baris = urutan di form nilai dan daftar nilai sertifikat.
// Daftar kosong berarti ikut daftar di atasnya (`fallback`), yang bisa disalin sebagai titik awal.
const props = defineProps({
  idPrefix: { type: String, required: true },
  label: { type: String, required: true },
  fallback: { type: Array, default: () => [] },
  fallbackLabel: { type: String, required: true },
  max: { type: Number, default: 12 },
});
const items = defineModel({ type: Array, required: true });

let seq = 0;
const row = (nama = '') => ({ uid: `${props.idPrefix}-${Date.now()}-${(seq += 1)}`, nama });
const inputId = (i) => `${props.idPrefix}-${i}`;
const focus = async (id) => {
  await nextTick();
  document.getElementById(id)?.focus();
};

// Nama ganda (tanpa membedakan huruf besar) ditandai di baris kedua dan seterusnya.
const duplicateOf = computed(() => items.value.map((item, i) => {
  const name = item.nama.trim().toLowerCase();
  if (!name) return null;
  const first = items.value.findIndex((other) => other.nama.trim().toLowerCase() === name);
  return first < i ? first + 1 : null;
}));

// Indeks fokus dihitung dari daftar baru: nilai `items` baru berubah setelah induknya memperbarui v-model.
function add() {
  const next = [...items.value, row()];
  items.value = next;
  focus(inputId(next.length - 1));
}
function remove(i) {
  const next = items.value.filter((_, j) => j !== i);
  items.value = next;
  focus(next.length ? inputId(Math.min(i, next.length - 1)) : `${props.idPrefix}-tambah`);
}
function move(i, delta) {
  const next = [...items.value];
  [next[i], next[i + delta]] = [next[i + delta], next[i]];
  items.value = next;
  focus(`${props.idPrefix}-${delta < 0 ? 'naik' : 'turun'}-${i + delta}`);
}
function copyFallback() {
  items.value = props.fallback.map((nama) => row(nama));
  focus(inputId(0));
}
const fallbackText = computed(() => (props.fallback.length ? `${props.fallbackLabel}: ${props.fallback.join(', ')}` : props.fallbackLabel));
const iconButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan-2 hover:text-teks disabled:cursor-not-allowed disabled:opacity-40 lg:size-9';
</script>

<template>
  <fieldset class="flex min-w-0 flex-col gap-2">
    <legend class="mb-1 text-sm font-medium text-teks-lembut">
      {{ label }}
    </legend>
    <div
      v-if="!items.length"
      class="flex flex-col items-start gap-3 rounded-md border border-dashed border-garis-kuat px-3 py-3"
    >
      <p class="text-sm text-teks">
        Belum ada kompetensi khusus. Saat ini peserta dinilai dengan {{ fallbackText }}.
      </p>
      <BaseButton
        v-if="fallback.length"
        variant="secondary"
        @click="copyFallback"
      >
        Salin {{ fallbackLabel }} untuk diubah
      </BaseButton>
    </div>
    <ol
      v-else
      class="flex flex-col gap-2"
    >
      <li
        v-for="(item, i) in items"
        :key="item.uid"
        class="flex flex-col gap-1"
      >
        <div class="flex items-center gap-1">
          <span
            class="w-6 shrink-0 text-right text-sm tabular-nums text-teks-samar"
            aria-hidden="true"
          >{{ i + 1 }}</span>
          <TextInput
            :id="inputId(i)"
            v-model="item.nama"
            :aria-label="`${label}, nomor ${i + 1}`"
            :invalid="Boolean(duplicateOf[i])"
            :described-by="duplicateOf[i] ? `${inputId(i)}-galat` : undefined"
            maxlength="60"
            class="ml-1 min-w-0 flex-1"
          />
          <button
            :id="`${idPrefix}-naik-${i}`"
            type="button"
            :class="iconButton"
            :disabled="i === 0"
            :aria-label="`Naikkan ${item.nama || `nomor ${i + 1}`}`"
            @click="move(i, -1)"
          >
            <AppIcon :icon="ArrowUp" />
          </button>
          <button
            :id="`${idPrefix}-turun-${i}`"
            type="button"
            :class="iconButton"
            :disabled="i === items.length - 1"
            :aria-label="`Turunkan ${item.nama || `nomor ${i + 1}`}`"
            @click="move(i, 1)"
          >
            <AppIcon :icon="ArrowDown" />
          </button>
          <button
            type="button"
            :class="[iconButton, 'hover:text-bahaya']"
            :aria-label="`Hapus ${item.nama || `nomor ${i + 1}`}`"
            @click="remove(i)"
          >
            <AppIcon :icon="TrashCan" />
          </button>
        </div>
        <p
          v-if="duplicateOf[i]"
          :id="`${inputId(i)}-galat`"
          class="pl-8 text-sm text-bahaya"
        >
          Sama dengan nomor {{ duplicateOf[i] }}.
        </p>
      </li>
    </ol>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <BaseButton
        :id="`${idPrefix}-tambah`"
        variant="text"
        :disabled="items.length >= max"
        @click="add"
      >
        <AppIcon :icon="Add" />
        Tambah kompetensi
      </BaseButton>
      <span
        v-if="items.length"
        class="text-sm tabular-nums text-teks-lembut"
      >{{ items.length }} dari {{ max }}</span>
    </div>
  </fieldset>
</template>
