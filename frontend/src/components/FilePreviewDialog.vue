<script setup>
import { computed, ref, watch } from 'vue';
import Download from '@carbon/icons/es/download/20';
import { saveBlob } from '../api/files';
import { useFilePreviewStore } from '../stores/file-preview';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';
import BaseDialog from './BaseDialog.vue';

// Penampil file: PDF memakai penampil bawaan browser, gambar tampil langsung, dan jenis lain tetap bisa diunduh. File dimuat lewat
// fetch berheader login, jadi tombol Unduh menyimpan file yang sudah dimuat, tanpa mengambil ulang. Dipasang sekali di App.vue dan
// bisa bertumpuk di atas modal detail.
const preview = useFilePreviewStore();
const open = computed({
  get: () => Boolean(preview.target),
  set: (value) => { if (!value) preview.close(); },
});

const state = ref('idle');
const blob = ref(null);
const url = ref(null);
const isPdf = (type) => type === 'application/pdf';
const isImage = (type) => type.startsWith('image/');
// Peramban HP tertentu tidak punya penampil PDF, dan iframe-nya akan tampil kosong.
const canShowPdf = () => navigator.pdfViewerEnabled !== false;
const kindOf = (type) => {
  if (isPdf(type)) return canShowPdf() ? 'pdf' : 'no-viewer';
  return isImage(type) ? 'image' : 'other';
};

function release() {
  if (url.value) URL.revokeObjectURL(url.value);
  url.value = null;
  blob.value = null;
}

// Hanya jawaban permintaan terakhir yang dipakai: file bisa ditutup atau diganti sebelum selesai dimuat.
let ticket = 0;
async function load() {
  const target = preview.target;
  const current = ++ticket;
  release();
  if (!target) {
    state.value = 'idle';
    return;
  }
  state.value = 'loading';
  try {
    const loaded = await target.load();
    if (current !== ticket) return;
    const kind = kindOf(loaded.type);
    blob.value = loaded;
    if (kind === 'pdf' || kind === 'image') url.value = URL.createObjectURL(loaded);
    state.value = kind;
  } catch {
    if (current === ticket) state.value = 'failed';
  }
}
watch(() => preview.target, load);

const download = () => saveBlob(blob.value, preview.target.name);
</script>

<template>
  <BaseDialog
    v-model:open="open"
    :title="preview.target?.name ?? ''"
    size="xl"
  >
    <iframe
      v-if="state === 'pdf'"
      :src="url"
      :title="preview.target?.name"
      class="h-[calc(100dvh-16rem)] min-h-80 w-full rounded-md border border-garis bg-permukaan"
    />
    <img
      v-else-if="state === 'image'"
      :src="url"
      :alt="preview.target?.name"
      class="mx-auto max-h-[calc(100dvh-16rem)] w-auto max-w-full object-contain"
    >
    <p
      v-else-if="state === 'loading'"
      class="py-10 text-center text-base text-teks-lembut"
      role="status"
    >
      Memuat file…
    </p>
    <p
      v-else-if="state === 'failed'"
      class="py-10 text-center text-base text-bahaya"
      role="alert"
    >
      File tidak dapat dimuat. Periksa koneksi lalu coba lagi.
    </p>
    <p
      v-else-if="state === 'no-viewer'"
      class="py-10 text-center text-base text-teks-lembut"
    >
      Browser ini tidak bisa menampilkan PDF di sini. Unduh file untuk membukanya.
    </p>
    <p
      v-else-if="state === 'other'"
      class="py-10 text-center text-base text-teks-lembut"
    >
      File ini tidak bisa ditampilkan di sini. Unduh file untuk membukanya.
    </p>
    <template #footer>
      <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <BaseButton
          v-if="state === 'failed'"
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
        <BaseButton
          v-else-if="blob"
          variant="secondary"
          @click="download"
        >
          <AppIcon :icon="Download" />
          Unduh
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
