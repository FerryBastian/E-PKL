<script setup>
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import Close from '@carbon/icons/es/close/20';
import AppIcon from '../../components/AppIcon';
import StatusChip from '../../components/StatusChip.vue';
import { formatPeriod } from '../../lib/format';
import { requestTypeLabels } from '../../lib/status';
import RequestDescription from './RequestDescription.vue';

// Panel deskripsi kuota di Kebutuhan PKL HRD (pilihan pengguna 2026-11-16, menggantikan deskripsi yang dibuka di bawah
// baris karena daftar jadi terdorong dan berat dilihat). Mulai 1696px panel menempel di kanan daftar dan tidak menutupinya,
// jadi baris lain tinggal diklik untuk mengganti isinya. Di bawah itu ruangnya tidak cukup untuk berdampingan, jadi panel
// menjadi lembar <dialog> dari kanan (fokus terkunci, Escape menutup). Fokus kembali ke tombol baris saat ditutup.
const props = defineProps({ request: { type: Object, default: null } });
const emit = defineEmits(['close']);
const titleId = useId();

const query = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 106rem)') : null;
const wide = ref(query?.matches ?? false);
const onMedia = (e) => { wide.value = e.matches; };
query?.addEventListener?.('change', onMedia);
onBeforeUnmount(() => query?.removeEventListener?.('change', onMedia));

const root = ref(null);
const heading = ref(null);
let returnFocusTo = null;

const place = computed(() => {
  const r = props.request;
  return r ? [r.division?.name, r.workshop?.name ?? 'Semua workshop'].filter(Boolean).join(', ') : '';
});

watch([() => props.request?.id, wide], async ([id], [prevId]) => {
  // Fokus dikembalikan ke tombol baris terakhir yang membuka panel, bukan ke sesuatu di dalam panel.
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  if (id && id !== prevId && !root.value?.contains?.(active)) returnFocusTo = active;
  await nextTick();
  const el = root.value;
  if (!el) return;
  if (!wide.value && id && !el.open) el.showModal?.();
  if (id && id !== prevId) heading.value?.focus();
});

function close() {
  if (!wide.value && root.value?.open) root.value.close();
  else finish();
}
// Dipanggil saat <dialog> tertutup (tombol tutup, Escape, atau klik latar) dan saat panel lebar ditutup.
function finish() {
  emit('close');
  if (returnFocusTo instanceof HTMLElement && returnFocusTo.isConnected) returnFocusTo.focus();
  returnFocusTo = null;
}
function onBackdrop(event) {
  if (event.target === root.value) close();
}
</script>

<template>
  <component
    :is="wide ? 'aside' : 'dialog'"
    v-if="request"
    id="deskripsi-kuota"
    ref="root"
    :aria-labelledby="titleId"
    data-panel-kuota
    :class="wide
      ? 'sticky top-[4.5rem] flex max-h-[calc(100dvh-5.5rem)] w-[26rem] shrink-0 flex-col overflow-hidden rounded-lg border border-garis bg-permukaan'
      : 'epkl-panel m-0 ml-auto h-dvh max-h-dvh w-full max-w-md flex-col open:flex overflow-hidden bg-permukaan p-0 text-teks shadow-xl'"
    @close="finish"
    @click="!wide && onBackdrop($event)"
    @keydown.esc="wide && close()"
  >
    <header class="flex shrink-0 items-start gap-3 border-b border-garis py-3 pr-2 pl-5">
      <div class="flex min-w-0 flex-1 flex-col gap-1 pt-1.5">
        <h2
          :id="titleId"
          ref="heading"
          tabindex="-1"
          class="text-base font-semibold text-teks"
          :class="{ 'font-mono': request.nomor }"
        >
          {{ request.nomor || 'Belum bernomor' }}
        </h2>
        <p class="text-sm text-teks-lembut">
          {{ place }}
        </p>
      </div>
      <button
        type="button"
        class="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan-2 hover:text-teks"
        aria-label="Tutup deskripsi"
        title="Tutup"
        @click="close"
      >
        <AppIcon :icon="Close" />
      </button>
    </header>
    <div class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
      <div class="flex flex-col gap-1.5">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <StatusChip :value="request.status" />
          <span
            v-if="request.pendaftaranDitutup"
            class="text-sm text-teks-lembut"
          >Pendaftaran ditutup</span>
        </div>
        <p class="text-sm tabular-nums text-teks">
          {{ request.jumlah }} peserta, {{ requestTypeLabels[request.jenis] }}<template v-if="request.periodeMulai">
            · {{ formatPeriod(request.periodeMulai, request.periodeSelesai) }}
          </template>
        </p>
      </div>
      <RequestDescription :request="request" />
    </div>
  </component>
</template>

<style>
@media (prefers-reduced-motion: no-preference) {
  .epkl-panel[open] {
    animation: epkl-geser 180ms ease-out;
  }
}
@keyframes epkl-geser {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}
</style>
