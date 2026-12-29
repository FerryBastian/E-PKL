<script setup>
import { computed, nextTick, onBeforeUnmount, provide, ref, useId, watch } from 'vue';
import Close from '@carbon/icons/es/close/20';
import { DRAWER_FOOTER } from '../lib/detail-modal';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';

// <dialog> bawaan browser: fokus terkunci di dalam dialog dan Escape menutup tanpa kode tambahan.
// `size="lg"` untuk formulir: lebar 768px, 1024px mulai layar 1024px supaya isian bisa berdampingan dan tidak perlu
// digulir; layar penuh di bawah 768px, isi digulir di antara judul dan footer.
// `size="media"` untuk kamera: lebar 768px di semua layar lebar, karena gambar tidak bertambah berguna bila dilebarkan.
// `size="xl"` untuk detail data (DetailOutlet): lebar 1152px setinggi layar, latar isi `dasar` seperti halaman.
// `size="drawer"` untuk detail peserta (permintaan pengguna 2026-12-29): laci setinggi layar dari kanan, selebar 896px;
// `drawer-sm` laci 576px untuk detail yang isinya satu kolom (Kebutuhan PKL). Scrollbar laci disembunyikan; tepi bawah
// memudar selama masih ada isi di bawahnya.
// Laci selalu ditutup lewat `requestClose` (juga Escape dan klik latar), supaya animasi keluarnya sempat berjalan.
// `dirty` menahan penutupan (Escape atau tombol tutup) sampai pengguna memastikan isiannya boleh dibuang.
const props = defineProps({
  title: { type: String, required: true },
  size: { type: String, default: 'md', validator: (v) => ['md', 'lg', 'media', 'xl', 'drawer', 'drawer-sm'].includes(v) },
  dirty: { type: Boolean, default: false },
});
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['closed']);

const dialog = ref(null);
const keepEditing = ref(null);
const titleId = useId();
const confirming = ref(false);
const drawer = computed(() => props.size.startsWith('drawer'));
let pressedBackdrop = false;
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

const footer = ref(null);
provide(DRAWER_FOOTER, footer);
const scroller = ref(null);
const content = ref(null);
const moreBelow = ref(false);
function measure() {
  const el = scroller.value;
  moreBelow.value = Boolean(el) && el.scrollTop + el.clientHeight < el.scrollHeight - 4;
  // Dibaca ToastRegion, supaya toast muncul di atas tombol kaki laci dan tidak menutupinya.
  if (footer.value) document.documentElement.style.setProperty('--kaki-laci', `${footer.value.offsetHeight}px`);
}
// Tinggi isi berubah setelah datanya dimuat, jadi diukur ulang saat isi atau lacinya berganti ukuran.
let observer = null;
watch(content, (el) => {
  observer?.disconnect();
  if (!el || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(measure);
  observer.observe(el);
  observer.observe(scroller.value);
  if (footer.value) observer.observe(footer.value);
}, { flush: 'post' });
onBeforeUnmount(() => {
  observer?.disconnect();
  if (drawer.value) document.documentElement.style.removeProperty('--kaki-laci');
});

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
  // Peristiwa `cancel` dari isian file di dalam dialog ikut naik ke sini; itu bukan permintaan menutup.
  if (event.target !== dialog.value) return;
  if (!props.dirty && !drawer.value) return;
  event.preventDefault();
  if (confirming.value) confirming.value = false;
  else requestClose();
}

// Chrome tidak lagi menahan event cancel yang berturut-turut tanpa interaksi lain, jadi Escape kedua menutup dialog dan
// isiannya hilang (audit 2026-11-19). Escape ditangani di keydown, sebelum menjadi permintaan menutup. Hanya untuk dialog
// ini sendiri: Escape di dialog lain yang bertumpuk di dalamnya diurus dialog itu.
function onKeydown(event) {
  if (event.key !== 'Escape' || event.defaultPrevented || !(props.dirty || drawer.value) || event.target.closest?.('dialog') !== dialog.value) return;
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

// Klik latar menutup laci. Ditandai saat ditekan, supaya menyeret teks sampai keluar laci tidak ikut menutupnya.
function onPointerDown(event) {
  pressedBackdrop = drawer.value && event.target === dialog.value;
}
function onClick(event) {
  if (pressedBackdrop && event.target === dialog.value) requestClose();
  pressedBackdrop = false;
}

// Mulai 1024px modal berada di tengah area isi (kiri = lebar sidebar dari AppLayout), tidak menimpa sidebar.
const centered = 'm-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] rounded-lg lg:left-[var(--lebar-sidebar,0px)] lg:w-[calc(100vw-var(--lebar-sidebar,0px)-3rem)]';
const sizeClasses = {
  // Di HP dialog kecil menempel ke bawah layar, supaya tombolnya terjangkau jempol.
  md: 'max-w-lg epkl-lembar max-md:mb-0 max-md:mt-auto max-md:w-full max-md:max-w-none max-md:rounded-b-none',
  lg: 'max-w-3xl lg:max-w-5xl max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none',
  media: 'max-w-3xl max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none',
  xl: 'max-w-6xl md:h-[calc(100dvh-4rem)] max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none',
  // Selebar layar di HP; mulai 768px menempel di kanan dengan sisi kiri bersudut.
  drawer: 'epkl-laci my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-4xl max-md:max-w-none md:rounded-l-lg',
  'drawer-sm': 'epkl-laci my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-xl max-md:max-w-none md:rounded-l-lg',
};
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="overflow-hidden bg-permukaan p-0 text-teks shadow-xl open:flex open:flex-col"
    :class="[drawer ? '' : ['epkl-dialog', centered], sizeClasses[size]]"
    @mousedown="onPointerDown"
    @click="onClick"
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
      v-if="drawer"
      ref="scroller"
      class="epkl-laci-isi min-h-0 flex-1 overflow-y-auto bg-dasar p-4 focus-visible:-outline-offset-2 md:p-6"
      tabindex="0"
      role="region"
      :aria-labelledby="titleId"
      @scroll.passive="measure"
    >
      <div ref="content">
        <slot />
      </div>
    </div>
    <div
      v-else
      class="min-h-0 flex-1 overflow-y-auto p-4 md:p-6"
      :class="{ 'bg-dasar': size === 'xl' }"
    >
      <slot />
    </div>
    <div
      v-if="drawer"
      class="relative h-0 shrink-0"
      aria-hidden="true"
    >
      <span
        class="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-linear-to-t from-dasar to-transparent transition-opacity duration-150"
        :class="{ 'opacity-0': !moreBelow }"
      />
    </div>
    <div
      v-if="drawer"
      ref="footer"
      class="shrink-0"
    />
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
/* Laci masuk dari kanan; keluarnya lewat <Transition name="epkl-laci"> di DetailOutlet, yang menahan elemennya sampai
   selesai bergeser. Dengan prefers-reduced-motion durasinya dipangkas aturan umum di main.css. */
.epkl-laci[open] {
  animation: epkl-geser-masuk 300ms cubic-bezier(0.16, 1, 0.3, 1);
}
/* Kilat di tepi laci saat terbuka (permintaan pengguna 2026-12-29): menandai dari mana laci datang, lalu padam. */
.epkl-laci::before {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 1;
  width: 4px;
  background: var(--color-primer);
  opacity: 0;
  pointer-events: none;
}
.epkl-laci[open]::before {
  animation: epkl-kilat 520ms ease-out;
}
@keyframes epkl-kilat {
  0%, 45% { opacity: 1; }
  100% { opacity: 0; }
}
.epkl-laci-isi {
  scrollbar-width: none;
}
.epkl-laci-isi::-webkit-scrollbar {
  display: none;
}
.epkl-laci::backdrop {
  transition: opacity 200ms ease-in;
}
.epkl-laci.epkl-laci-leave-active {
  transition: transform 240ms cubic-bezier(0.6, 0, 0.9, 0.4);
}
.epkl-laci.epkl-laci-leave-to {
  transform: translateX(100%);
}
.epkl-laci.epkl-laci-leave-to::backdrop {
  opacity: 0;
}
@keyframes epkl-geser-masuk {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}
@keyframes epkl-naik {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
</style>
