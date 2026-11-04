<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import DocumentIcon from '@carbon/icons/es/document/20';
import Download from '@carbon/icons/es/download/20';
import View from '@carbon/icons/es/view/20';
import { downloadFile, fileObjectUrl } from '../api/files';
import { isImage } from '../lib/chat-files';
import { formatSize } from '../lib/upload-rules';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';
import BaseDialog from './BaseDialog.vue';

// Lampiran di gelembung chat. File dimuat lewat fetch berheader login, karena tidak bisa dibuka lewat alamat biasa. Gambar
// tampil langsung dan membesar di modal; bila gagal dimuat, turun menjadi kartu file. PDF dibuka di modal memakai penampil
// bawaan browser dan baru dimuat saat dibuka. Word dan Excel tidak bisa ditampilkan browser, jadi kartunya langsung mengunduh.
const props = defineProps({
  file: { type: Object, required: true },
  mine: { type: Boolean, default: false },
});

defineEmits(['loaded']);

const url = ref(null);
const failed = ref(false);
const enlarged = ref(false);
const showImage = () => isImage(props.file.mime) && !failed.value;
const isPdf = computed(() => props.file.mime === 'application/pdf');
const pdfOpen = ref(false);
// Peramban HP tertentu tidak punya penampil PDF, dan iframe-nya akan tampil kosong.
const canShowPdf = () => navigator.pdfViewerEnabled !== false;

let released = false;
async function loadFile() {
  try {
    const objectUrl = await fileObjectUrl(props.file.id);
    if (released) URL.revokeObjectURL(objectUrl);
    else url.value = objectUrl;
  } catch {
    failed.value = true;
  }
}
if (isImage(props.file.mime)) loadFile();
function openPdf() {
  pdfOpen.value = true;
  failed.value = false;
  if (!url.value && canShowPdf()) loadFile();
}
onBeforeUnmount(() => {
  released = true;
  if (url.value) URL.revokeObjectURL(url.value);
});

const download = () => downloadFile(props.file.id, props.file.originalName);
</script>

<template>
  <template v-if="showImage()">
    <button
      v-if="url"
      type="button"
      class="block overflow-hidden rounded-md"
      :aria-label="`Perbesar ${file.originalName}`"
      @click="enlarged = true"
    >
      <img
        :src="url"
        :alt="file.originalName"
        class="max-h-72 w-auto max-w-full object-contain"
        @load="$emit('loaded')"
      >
    </button>
    <div
      v-else
      class="h-40 w-56 max-w-full rounded-md bg-black/10"
      role="status"
      aria-label="Memuat gambar"
    />
    <BaseDialog
      v-model:open="enlarged"
      :title="file.originalName"
      size="lg"
    >
      <img
        :src="url"
        :alt="file.originalName"
        class="mx-auto max-h-[70dvh] w-auto max-w-full object-contain"
      >
      <template #footer>
        <BaseButton
          variant="secondary"
          @click="download"
        >
          <AppIcon :icon="Download" />
          Unduh
        </BaseButton>
      </template>
    </BaseDialog>
  </template>
  <button
    v-else
    type="button"
    class="flex min-h-14 w-full max-w-72 items-center gap-3 rounded-md px-3 py-2 text-left"
    :class="mine ? 'bg-white/15 hover:bg-white/25' : 'bg-permukaan-2 hover:bg-garis'"
    :aria-label="`${isPdf ? 'Buka' : 'Unduh'} ${file.originalName}`"
    @click="isPdf ? openPdf() : download()"
  >
    <AppIcon
      :icon="DocumentIcon"
      class="shrink-0"
    />
    <span class="min-w-0 flex-1">
      <span class="block truncate text-sm font-semibold">{{ file.originalName }}</span>
      <span class="block text-xs tabular-nums opacity-80">{{ formatSize(file.size) }}</span>
    </span>
    <AppIcon
      :icon="isPdf ? View : Download"
      class="shrink-0"
    />
  </button>
  <BaseDialog
    v-if="isPdf"
    v-model:open="pdfOpen"
    :title="file.originalName"
    size="xl"
  >
    <iframe
      v-if="pdfOpen && canShowPdf() && url"
      :src="url"
      :title="file.originalName"
      class="h-[calc(100dvh-16rem)] min-h-80 w-full rounded-md border border-garis bg-permukaan"
    />
    <p
      v-else-if="pdfOpen && !canShowPdf()"
      class="py-10 text-center text-base text-teks-lembut"
    >
      Browser ini tidak bisa menampilkan PDF di sini. Unduh file untuk membukanya.
    </p>
    <p
      v-else-if="pdfOpen && failed"
      class="py-10 text-center text-base text-bahaya"
      role="alert"
    >
      PDF tidak dapat dimuat. Coba lagi, atau unduh filenya.
    </p>
    <p
      v-else-if="pdfOpen"
      class="py-10 text-center text-base text-teks-lembut"
      role="status"
    >
      Memuat PDF…
    </p>
    <template #footer>
      <BaseButton
        variant="secondary"
        @click="download"
      >
        <AppIcon :icon="Download" />
        Unduh
      </BaseButton>
    </template>
  </BaseDialog>
</template>
