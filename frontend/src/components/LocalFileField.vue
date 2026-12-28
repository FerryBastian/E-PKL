<script setup>
import { onMounted, ref } from 'vue';
import DocumentAttachment from '@carbon/icons/es/document--attachment/20';
import ErrorFilled from '@carbon/icons/es/error--filled/16';
import { shrinkImage } from '../lib/chat-photo';
import { formatSize, maxBytesFor, loadUploadRules, sizeError } from '../lib/upload-rules';
import AppIcon from './AppIcon';

// Field file untuk formulir publik: file disimpan di browser dan dikirim bersama isian lain saat formulir dikirim.
defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  error: { type: String, default: '' },
});
const file = defineModel({ type: [Object, null], default: null });
const rules = ref(null);
const localError = ref('');

onMounted(async () => {
  try {
    rules.value = await loadUploadRules({ publicPage: true });
  } catch {
    rules.value = null;
  }
});

async function onChange(event) {
  const picked = event.target.files?.[0];
  event.target.value = '';
  if (!picked) return;
  localError.value = '';
  // Foto JPG yang melebihi batas gambar dikecilkan dulu, supaya foto HP tidak ditolak.
  const chosen = rules.value ? await shrinkImage(picked, maxBytesFor(picked, rules.value)) : picked;
  localError.value = sizeError(chosen, rules.value, 'pilih lagi');
  if (localError.value) return;
  file.value = chosen;
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <span
      :id="`${id}-label`"
      class="text-sm font-medium text-teks-lembut"
    >{{ label }}</span>
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
      <input
        :id="id"
        type="file"
        class="sr-only"
        :accept="rules?.accept"
        :aria-labelledby="`${id}-label`"
        :aria-describedby="`${id}-info`"
        :aria-invalid="error || localError ? 'true' : undefined"
        @change="onChange"
      >
      <label
        :for="id"
        class="tombol inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-garis-kuat bg-permukaan px-4 text-sm font-medium text-tautan transition-colors duration-150 hover:bg-primer-lembut"
      >
        {{ file ? 'Ganti file' : 'Pilih file' }}
      </label>
      <span
        v-if="file"
        class="flex min-w-0 items-center gap-2 text-sm text-teks"
      >
        <AppIcon
          :icon="DocumentAttachment"
          class="text-teks-lembut"
        />
        <span class="truncate">{{ file.name }}</span>
        <span class="shrink-0 tabular-nums text-teks-lembut">{{ formatSize(file.size) }}</span>
      </span>
    </div>
    <p
      v-if="localError || error"
      class="flex items-start gap-1.5 text-sm text-bahaya"
    >
      <AppIcon
        :icon="ErrorFilled"
        class="mt-0.5"
      />
      <span>{{ localError || error }}</span>
    </p>
    <p
      :id="`${id}-info`"
      class="text-sm text-teks-samar"
    >
      {{ rules ? rules.hint : 'Jenis dan ukuran file diperiksa saat dikirim.' }}
    </p>
  </div>
</template>

<style scoped>
input:focus-visible + label {
  outline: 2px solid var(--color-primer);
  outline-offset: 2px;
}
</style>
