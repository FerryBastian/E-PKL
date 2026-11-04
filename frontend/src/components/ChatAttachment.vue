<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import DocumentIcon from '@carbon/icons/es/document/20';
import Download from '@carbon/icons/es/download/20';
import View from '@carbon/icons/es/view/20';
import { downloadFile, fileObjectUrl } from '../api/files';
import { isImage } from '../lib/chat-files';
import { formatSize } from '../lib/upload-rules';
import { useFilePreviewStore } from '../stores/file-preview';
import AppIcon from './AppIcon';

// Lampiran di gelembung chat. Gambar dimuat lewat fetch berheader login dan tampil langsung; bila gagal dimuat, turun menjadi kartu
// file. Gambar dan PDF dibuka di penampil file bersama. Word dan Excel tidak bisa ditampilkan browser, jadi kartunya langsung
// mengunduh. Komponen hilang saat pesannya dihapus, dan penampilnya ikut ditutup supaya file itu tidak tertinggal di layar.
const props = defineProps({
  file: { type: Object, required: true },
  mine: { type: Boolean, default: false },
});

defineEmits(['loaded']);

const files = useFilePreviewStore();
const url = ref(null);
const failed = ref(false);
const showImage = () => isImage(props.file.mime) && !failed.value;
const viewable = computed(() => props.file.mime === 'application/pdf' || isImage(props.file.mime));

let released = false;
async function loadImage() {
  try {
    const objectUrl = await fileObjectUrl(props.file.id);
    if (released) URL.revokeObjectURL(objectUrl);
    else url.value = objectUrl;
  } catch {
    failed.value = true;
  }
}
if (isImage(props.file.mime)) loadImage();
onBeforeUnmount(() => {
  released = true;
  if (url.value) URL.revokeObjectURL(url.value);
  files.closeIf(props.file.id);
});

const openFile = () => (viewable.value ? files.openFile(props.file) : downloadFile(props.file.id, props.file.originalName));
</script>

<template>
  <template v-if="showImage()">
    <button
      v-if="url"
      type="button"
      class="block overflow-hidden rounded-md"
      :aria-label="`Perbesar ${file.originalName}`"
      @click="openFile"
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
  </template>
  <button
    v-else
    type="button"
    class="flex min-h-14 w-full max-w-72 items-center gap-3 rounded-md px-3 py-2 text-left"
    :class="mine ? 'bg-white/15 hover:bg-white/25' : 'bg-permukaan-2 hover:bg-garis'"
    :aria-label="`${viewable ? 'Buka' : 'Unduh'} ${file.originalName}`"
    @click="openFile"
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
      :icon="viewable ? View : Download"
      class="shrink-0"
    />
  </button>
</template>
