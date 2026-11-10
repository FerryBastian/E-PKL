<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { apiBlob } from '../../api/client';
import { removeCompanyImage, uploadCompanyImage } from '../../api/companies';
import BaseButton from '../../components/BaseButton.vue';

// Satu gambar sertifikat (logo, cap, atau tanda tangan) dengan pratinjau, unggah atau ganti, dan hapus. Berlaku untuk
// perusahaan yang sedang dipilih; sertifikat berikutnya memakai gambar ini.
const props = defineProps({
  jenis: { type: String, required: true },
  label: { type: String, required: true },
  hint: { type: String, default: '' },
  fileId: { type: Number, default: null },
});
const emit = defineEmits(['saved']);
const input = ref(null);
const preview = ref('');
const busy = ref('');
const error = ref('');

async function loadPreview(id) {
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = '';
  if (!id) return;
  try {
    preview.value = URL.createObjectURL(await apiBlob(`/files/${id}`));
  } catch {
    preview.value = '';
  }
}
watch(() => props.fileId, loadPreview, { immediate: true });
onBeforeUnmount(() => { if (preview.value) URL.revokeObjectURL(preview.value); });

async function run(kind, action) {
  busy.value = kind;
  error.value = '';
  try {
    emit('saved', await action());
  } catch (err) {
    error.value = err.message;
  } finally {
    busy.value = '';
    if (input.value) input.value.value = '';
  }
}
const onFile = (event) => {
  const [file] = event.target.files;
  if (file) run('upload', () => uploadCompanyImage(props.jenis, file));
};
const remove = () => run('remove', () => removeCompanyImage(props.jenis));
</script>

<template>
  <div class="flex flex-col gap-2 rounded-md border border-garis p-3">
    <span class="text-sm font-medium text-teks-lembut">{{ label }}</span>
    <div class="flex h-24 items-center justify-center rounded-sm bg-permukaan-2">
      <img
        v-if="preview"
        :src="preview"
        :alt="`${label} saat ini`"
        class="max-h-20 max-w-full object-contain"
      >
      <span
        v-else
        class="px-2 text-center text-sm text-teks-samar"
      >Belum diunggah</span>
    </div>
    <p
      v-if="hint"
      class="text-xs text-teks-lembut"
    >
      {{ hint }}
    </p>
    <p
      v-if="error"
      role="alert"
      class="text-sm text-bahaya"
    >
      {{ error }}
    </p>
    <input
      ref="input"
      type="file"
      accept="image/png,image/jpeg"
      class="sr-only"
      :aria-label="`Pilih gambar ${label.toLowerCase()}`"
      tabindex="-1"
      @change="onFile"
    >
    <div class="flex flex-wrap gap-2">
      <BaseButton
        variant="secondary"
        compact
        :loading="busy === 'upload'"
        loading-text="Mengunggah…"
        @click="input?.click()"
      >
        {{ fileId ? 'Ganti' : 'Unggah' }}
      </BaseButton>
      <BaseButton
        v-if="fileId"
        variant="danger-soft"
        compact
        :loading="busy === 'remove'"
        loading-text="Menghapus…"
        @click="remove"
      >
        Hapus
      </BaseButton>
    </div>
  </div>
</template>
