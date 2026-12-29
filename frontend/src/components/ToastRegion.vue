<script setup>
import Close from '@carbon/icons/es/close/16';
import Chat from '@carbon/icons/es/chat/20';
import CheckmarkFilled from '@carbon/icons/es/checkmark--filled/20';
import { onMounted, ref, watch } from 'vue';
import { useToastStore } from '../stores/toast';
import AppIcon from './AppIcon';

const toast = useToastStore();

// Dialog modal berada di top layer browser, jadi z-index biasa selalu kalah dan toast dari aksi di dalam modal tertutup
// (audit 2026-11-19). Wadah toast dijadikan popover supaya ikut top layer, dan dibuka ulang setiap ada toast baru supaya
// naik di atas dialog yang dibuka sesudahnya. Dibuka ulang sebelum DOM diperbarui, jadi wilayah aria-live sudah tampil saat
// isinya bertambah dan pembaca layar tetap mengumumkannya.
const region = ref(null);
const raise = () => {
  const el = region.value;
  if (!el || typeof el.showPopover !== 'function') return;
  if (el.matches(':popover-open')) el.hidePopover();
  el.showPopover();
};
onMounted(raise);
watch(() => toast.items.length, (count, before) => {
  if (count > before) raise();
}, { flush: 'pre' });
</script>

<template>
  <div
    ref="region"
    popover="manual"
    aria-live="polite"
    class="pointer-events-none fixed inset-x-4 top-auto bottom-[calc(1rem+max(var(--bilah-bawah),var(--kaki-laci,0px)))] z-50 m-0 flex h-auto w-auto flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 md:inset-x-auto md:right-6 md:items-end"
  >
    <div
      v-for="item in toast.items"
      :key="item.id"
      class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-garis bg-permukaan p-3 pl-4 text-sm text-teks shadow-md"
    >
      <AppIcon
        :icon="item.kind === 'message' ? Chat : CheckmarkFilled"
        class="mt-0.5"
        :class="item.kind === 'message' ? 'text-tautan' : 'text-sukses'"
      />
      <div class="min-w-0 flex-1 pt-0.5">
        <p :class="item.kind === 'message' ? 'font-semibold' : ''">
          {{ item.message }}
        </p>
        <p
          v-if="item.detail"
          class="mt-0.5 line-clamp-2 break-words text-teks-lembut"
        >
          {{ item.detail }}
        </p>
        <RouterLink
          v-if="item.to"
          :to="item.to"
          class="inline-flex min-h-11 items-center font-semibold text-tautan underline-offset-2 hover:underline"
          @click="toast.dismiss(item.id)"
        >
          Buka chat
        </RouterLink>
      </div>
      <button
        type="button"
        class="-my-1.5 -mr-1.5 inline-flex size-11 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan-2"
        aria-label="Tutup pemberitahuan"
        @click="toast.dismiss(item.id)"
      >
        <AppIcon :icon="Close" />
      </button>
    </div>
  </div>
</template>
