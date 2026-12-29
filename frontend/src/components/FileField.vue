<script setup>
import { onMounted, ref, useId } from 'vue';
import DocumentAttachment from '@carbon/icons/es/document--attachment/20';
import ErrorFilled from '@carbon/icons/es/error--filled/16';
import { uploadFile } from '../api/files';
import { shrinkImage } from '../lib/chat-photo';
import { formatSize, maxBytesFor, loadUploadRules, sizeError } from '../lib/upload-rules';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';
import { useToastStore } from '../stores/toast';

// File langsung diunggah saat dipilih; formulir hanya menyimpan id file hasil unggahan.
const props = defineProps({
  label: { type: String, required: true },
  category: { type: String, required: true },
  current: { type: Object, default: null },
  optional: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const fileId = defineModel({ type: [Number, null], default: null });

const id = useId();
const toast = useToastStore();
const input = ref(null);
const rules = ref(null);
const chosen = ref(props.current);
const uploading = ref(false);
const localError = ref('');

onMounted(async () => {
  try {
    rules.value = await loadUploadRules();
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
  const file = rules.value ? await shrinkImage(picked, maxBytesFor(picked, rules.value)) : picked;
  localError.value = sizeError(file, rules.value);
  if (localError.value) return;
  uploading.value = true;
  try {
    const uploaded = await uploadFile(file, props.category);
    chosen.value = uploaded;
    fileId.value = uploaded.id;
    toast.success(`${uploaded.originalName ?? file.name} diunggah.`);
  } catch (error) {
    localError.value = error.message;
  } finally {
    uploading.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <span
      :id="`${id}-label`"
      class="text-sm font-medium text-teks-lembut"
    >
      {{ label }}<span
        v-if="optional"
        class="font-normal"
      > (opsional)</span>
    </span>
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
      <input
        ref="input"
        type="file"
        class="hidden"
        :accept="rules?.accept"
        :aria-labelledby="`${id}-label`"
        @change="onChange"
      >
      <BaseButton
        :id="id"
        variant="secondary"
        :loading="uploading"
        loading-text="Mengunggah…"
        :aria-labelledby="`${id}-label ${id}`"
        :aria-describedby="`${id}-info`"
        @click="input.click()"
      >
        {{ chosen ? 'Ganti file' : 'Pilih file' }}
      </BaseButton>
      <span
        v-if="chosen"
        class="flex min-w-0 items-center gap-2 text-sm text-teks"
      >
        <AppIcon
          :icon="DocumentAttachment"
          class="text-teks-lembut"
        />
        <span class="truncate">{{ chosen.originalName }}</span>
        <span class="shrink-0 tabular-nums text-teks-lembut">{{ formatSize(chosen.size) }}</span>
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
      {{ rules ? rules.hint : 'Jenis dan ukuran file diperiksa saat diunggah.' }}
    </p>
  </div>
</template>
