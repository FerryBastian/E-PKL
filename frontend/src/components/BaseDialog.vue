<script setup>
import { nextTick, ref, useId, watch } from 'vue';
import Close from '@carbon/icons/es/close/20';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';

// <dialog> bawaan browser: fokus terkunci di dalam dialog dan Escape menutup tanpa kode tambahan.
// `size="lg"` untuk formulir: lebar 768px, 1024px mulai layar 1024px supaya isian bisa berdampingan dan tidak perlu
// digulir; layar penuh di bawah 768px, isi digulir di antara judul dan footer.
// `size="media"` untuk kamera: lebar 768px di semua layar lebar, karena gambar tidak bertambah berguna bila dilebarkan.
// `size="xl"` untuk detail data (DetailOutlet): lebar 1152px setinggi layar, latar isi `dasar` seperti halaman.
// `dirty` menahan penutupan (Escape atau tombol tutup) sampai pengguna memastikan isiannya boleh dibuang.
const props = defineProps({
  title: { type: String, required: true },
  size: { type: String, default: 'md', validator: (v) => ['md', 'lg', 'media', 'xl', 'wide'].includes(v) },
  dirty: { type: Boolean, default: false },
});
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['closed']);

const dialog = ref(null);
const keepEditing = ref(null);
const titleId = useId();
const confirming = ref(false);
let returnFocusTo = null;

watch(open, async (value) => {
  confirming.value = false;
  await nextTick();
  if (!dialog.value) return;
  if (value && !dialog.value.open) {
    returnFocusTo = document.activeElement;
    dialog.value.showModal();
  } else if (!value && dialog.value.open) {
    dialog.value.close();
  }
}, { immediate: true });

async function requestClose() {
  if (!props.dirty) {
    open.value = false;
    return;
  }
  confirming.value = true;
  await nextTick();
  keepEditing.value?.$el.focus();
}

// Dipakai tombol Batal di footer supaya melewati penjaga isian yang sama dengan tombol tutup.
defineExpose({ requestClose });

function onCancel(event) {
  if (!props.dirty) return;
  event.preventDefault();
  if (confirming.value) confirming.value = false;
  else requestClose();
}

// Chrome tidak lagi menahan event cancel yang berturut-turut tanpa interaksi lain, jadi Escape kedua menutup dialog dan
// isiannya hilang (audit 2026-11-19). Escape ditangani di keydown, sebelum menjadi permintaan menutup. Hanya untuk dialog
// ini sendiri: Escape di dialog lain yang bertumpuk di dalamnya diurus dialog itu.
function onKeydown(event) {
  if (event.key !== 'Escape' || !props.dirty || event.target.closest?.('dialog') !== dialog.value) return;
  event.preventDefault();
  if (confirming.value) confirming.value = false;
  else requestClose();
}

function onClose() {
  // Tertutup oleh browser (mis. tombol Kembali Android) padahal isian belum boleh dibuang: buka lagi dan minta kepastian.
  if (open.value && props.dirty && dialog.value) {
    dialog.value.showModal();
    requestClose();
    return;
  }
  open.value = false;
  if (returnFocusTo instanceof HTMLElement) returnFocusTo.focus();
  returnFocusTo = null;
  emit('closed');
}

const sizeClasses = {
  // Di HP dialog kecil menempel ke bawah layar, supaya tombolnya terjangkau jempol.
  md: 'max-w-lg epkl-lembar max-md:mb-0 max-md:mt-auto max-md:w-full max-md:max-w-none max-md:rounded-b-none',
  lg: 'max-w-3xl lg:max-w-5xl max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none',
  media: 'max-w-3xl max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none',
  xl: 'max-w-6xl md:h-[calc(100dvh-4rem)] max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none',
  // `wide`: detail dengan banyak kartu (detail peserta). Sama dengan xl, lalu melebar mengisi area isi (maks. 1600px) mulai
  // 1536px supaya kartu bisa tiga kolom dan data terlihat tanpa menggulir.
  wide: 'max-w-6xl 2xl:max-w-[100rem] md:h-[calc(100dvh-4rem)] max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none',
};
</script>

<template>
  <!-- Mulai 1024px modal berada di tengah area isi (kiri = lebar sidebar dari AppLayout), tidak menimpa sidebar. -->
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="epkl-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-hidden rounded-lg bg-permukaan p-0 text-teks shadow-xl open:flex open:flex-col lg:left-[var(--lebar-sidebar,0px)] lg:w-[calc(100vw-var(--lebar-sidebar,0px)-3rem)]"
    :class="sizeClasses[size]"
    @cancel="onCancel"
    @keydown="onKeydown"
    @close="onClose"
  >
    <div class="flex shrink-0 items-start justify-between gap-4 border-b border-garis px-4 py-3 md:px-6">
      <h2
        :id="titleId"
        class="pt-2 text-lg font-semibold"
      >
        {{ title }}
      </h2>
      <div class="flex shrink-0 items-center gap-1">
        <slot name="actions" />
        <button
          type="button"
          class="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan-2"
          aria-label="Tutup dialog"
          title="Tutup"
          @click="requestClose"
        >
          <AppIcon :icon="Close" />
        </button>
      </div>
    </div>
    <div
      v-if="confirming"
      role="alert"
      class="flex shrink-0 flex-col gap-3 border-b border-garis bg-warn-latar px-4 py-3 text-sm text-warn md:flex-row md:items-center md:justify-between md:px-6"
    >
      <p class="font-medium">
        Isian belum disimpan. Tutup dan buang isian ini?
      </p>
      <div class="flex flex-col-reverse gap-2 sm:flex-row">
        <BaseButton
          ref="keepEditing"
          variant="secondary"
          @click="confirming = false"
        >
          Lanjut mengisi
        </BaseButton>
        <BaseButton
          variant="danger"
          @click="open = false"
        >
          Tutup tanpa menyimpan
        </BaseButton>
      </div>
    </div>
    <div
      class="min-h-0 flex-1 overflow-y-auto p-4 md:p-6"
      :class="{ 'bg-dasar': size === 'xl' }"
    >
      <slot />
    </div>
    <div
      v-if="$slots.footer"
      class="shrink-0 border-t border-garis px-4 py-3 max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-6"
    >
      <slot name="footer" />
    </div>
  </dialog>
</template>

<style>
.epkl-dialog[open] {
  animation: epkl-fade 150ms ease-out;
}
@keyframes epkl-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (width < 48rem) {
  .epkl-lembar[open] {
    animation: epkl-naik 200ms ease-out;
  }
}
@keyframes epkl-naik {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
</style>
