<script setup>
import { nextTick, ref, useId, watch } from 'vue';
import Close from '@carbon/icons/es/close/20';
import AppIcon from './AppIcon';

// <dialog> bawaan browser: fokus terkunci di dalam dialog dan Escape menutup tanpa kode tambahan.
defineProps({ title: { type: String, required: true } });
const open = defineModel('open', { type: Boolean, default: false });

const dialog = ref(null);
const titleId = useId();
let returnFocusTo = null;

watch(open, async (value) => {
  await nextTick();
  if (!dialog.value) return;
  if (value && !dialog.value.open) {
    returnFocusTo = document.activeElement;
    dialog.value.showModal();
  } else if (!value && dialog.value.open) {
    dialog.value.close();
  }
}, { immediate: true });

function onClose() {
  open.value = false;
  if (returnFocusTo instanceof HTMLElement) returnFocusTo.focus();
  returnFocusTo = null;
}
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="epkl-dialog m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg bg-permukaan p-0 text-teks shadow-xl"
    @close="onClose"
  >
    <div class="flex items-start justify-between gap-4 border-b border-garis px-4 py-3 md:px-6">
      <h2
        :id="titleId"
        class="pt-2 text-lg font-semibold"
      >
        {{ title }}
      </h2>
      <button
        type="button"
        class="inline-flex size-11 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan-2"
        aria-label="Tutup dialog"
        title="Tutup"
        @click="open = false"
      >
        <AppIcon :icon="Close" />
      </button>
    </div>
    <div class="p-4 md:p-6">
      <slot />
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
</style>
