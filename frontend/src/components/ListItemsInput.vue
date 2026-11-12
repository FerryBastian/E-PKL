<script setup>
import { nextTick, ref, watch } from 'vue';
import Close from '@carbon/icons/es/close/16';
import Add from '@carbon/icons/es/add/16';
import AppIcon from './AppIcon';
import { buttonClasses } from './button-classes';

// Isian daftar berbutir (2026-11-12, mis. Tugas selama PKL): satu kotak per butir, karena hasilnya tampil sebagai daftar
// berpoin. Nilainya tetap teks satu butir per baris, sama dengan isian lama, jadi data tersimpan tidak berubah.
// Enter menambah butir di bawahnya, Backspace pada butir kosong menghapusnya. Kotak pertama memakai `id` dari BaseField
// supaya label dan ringkasan galat menunjuk ke sana; kotak berikutnya diberi label sendiri.
// Mulai 1024px baris dan tombol hapusnya 36px (seperti baris AspectListEditor) supaya daftar di dialog kebutuhan tetap muat.
const props = defineProps({
  id: { type: String, required: true },
  noun: { type: String, required: true },
  // Contoh isi di kotak pertama, pengganti teks bantuan di bawah isian supaya formulir di dialog tetap ringkas.
  placeholder: { type: String, default: '' },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
});
const model = defineModel({ type: String, default: '' });

const split = (text) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
const joined = (rows) => rows.map((row) => row.trim()).filter(Boolean).join('\n');
const rows = ref(split(model.value).length ? split(model.value) : ['']);
const inputs = ref([]);

// Perubahan dari luar (mis. disalin dari pengajuan sebelumnya) mengganti butir; ketikan sendiri tidak memicu ulang.
watch(model, (value) => {
  if (value !== joined(rows.value)) rows.value = split(value).length ? split(value) : [''];
});
watch(rows, (value) => { model.value = joined(value); }, { deep: true });

const inputId = (i) => (i === 0 ? props.id : `${props.id}-${i}`);
const focusRow = async (i) => {
  await nextTick();
  inputs.value[i]?.focus();
};
function addAfter(i) {
  rows.value.splice(i + 1, 0, '');
  focusRow(i + 1);
}
function remove(i) {
  rows.value.splice(i, 1);
  if (!rows.value.length) rows.value.push('');
  focusRow(Math.max(0, i - 1));
}
function onBackspace(event, i) {
  if (rows.value[i] === '' && rows.value.length > 1) {
    event.preventDefault();
    remove(i);
  }
}
</script>

<template>
  <div class="grid gap-2">
    <div
      v-for="(row, i) in rows"
      :key="i"
      class="flex items-center gap-2"
    >
      <input
        :id="inputId(i)"
        :ref="(el) => { inputs[i] = el; }"
        v-model="rows[i]"
        type="text"
        :aria-label="i === 0 ? undefined : `${noun} ${i + 1}`"
        :placeholder="i === 0 ? placeholder : ''"
        :aria-invalid="invalid ? 'true' : undefined"
        :aria-describedby="i === 0 ? describedBy : undefined"
        class="h-11 w-full rounded-md border border-garis-kuat bg-permukaan px-3 text-base text-teks transition-colors duration-150 placeholder:text-teks-samar aria-invalid:border-bahaya lg:h-9"
        @keydown.enter.prevent="addAfter(i)"
        @keydown.backspace="onBackspace($event, i)"
      >
      <button
        v-if="rows.length > 1"
        type="button"
        class="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-teks-lembut transition-colors duration-150 hover:bg-permukaan-2 hover:text-bahaya lg:size-9"
        :aria-label="`Hapus ${noun.toLowerCase()} ${i + 1}`"
        :title="`Hapus ${noun.toLowerCase()} ${i + 1}`"
        @click="remove(i)"
      >
        <AppIcon :icon="Close" />
      </button>
    </div>
    <button
      type="button"
      :class="[buttonClasses('text', { compact: true }), 'justify-self-start']"
      @click="addAfter(rows.length - 1)"
    >
      <AppIcon :icon="Add" />
      Tambah {{ noun.toLowerCase() }}
    </button>
  </div>
</template>
