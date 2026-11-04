<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import FaceSatisfied from '@carbon/icons/es/face--satisfied/20';
import { chatEmojis } from '../lib/chat-emoji';
import AppIcon from './AppIcon';

// Tombol emoji di dalam kolom ketik. Panel tetap terbuka setelah emoji dipilih, supaya beberapa emoji bisa dipilih berurutan.
// Panelnya `fixed`, karena kolom ketik bisa terlalu sempit atau terlalu dekat ke tepi layar untuk menampungnya.
defineProps({ disabled: { type: Boolean, default: false } });
const emit = defineEmits(['pick']);

const COLUMNS = 6;
const EDGE = 8;

const root = ref(null);
const trigger = ref(null);
const panel = ref(null);
const panelId = useId();
const open = ref(false);
const placement = ref({ left: 0, bottom: 0 });
const buttons = () => [...(panel.value?.querySelectorAll('button') ?? [])];

function place() {
  if (!panel.value) return;
  const composer = root.value.parentElement.getBoundingClientRect();
  const widest = window.innerWidth - panel.value.offsetWidth - EDGE;
  placement.value = {
    left: Math.max(EDGE, Math.min(composer.left, widest)),
    bottom: window.innerHeight - composer.top + EDGE,
  };
}
function close() {
  open.value = false;
}
function dismiss() {
  if (!open.value) return;
  close();
  trigger.value?.focus();
}
async function toggle(event) {
  if (open.value) {
    close();
    return;
  }
  open.value = true;
  await nextTick();
  place();
  // detail 0 berarti ditekan lewat keyboard; dengan kursor, fokus tetap di kolom ketik supaya bisa lanjut mengetik.
  if (event.detail === 0) buttons()[0]?.focus();
}
const choose = (emoji, event) => emit('pick', emoji, { keyboard: event.detail === 0 });

const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUMNS, ArrowUp: -COLUMNS };
function onPanelKey(event) {
  if (event.key === 'Tab') {
    event.preventDefault();
    dismiss();
    return;
  }
  if (!(event.key in moves)) return;
  event.preventDefault();
  const list = buttons();
  list[list.indexOf(event.target) + moves[event.key]]?.focus();
}

const onOutsidePress = (event) => {
  if (open.value && !root.value?.contains(event.target)) close();
};
onMounted(() => {
  document.addEventListener('pointerdown', onOutsidePress);
  // Keyboard HP mengubah tinggi layar, jadi panel mengikuti, bukan tertutup.
  window.addEventListener('resize', place);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutsidePress);
  window.removeEventListener('resize', place);
});
defineExpose({ close });
</script>

<template>
  <div
    ref="root"
    class="absolute bottom-0 left-0"
    @keydown.esc="dismiss"
  >
    <button
      ref="trigger"
      type="button"
      class="inline-flex size-11 items-center justify-center rounded-md text-teks-lembut transition-colors duration-150 hover:text-tautan disabled:cursor-not-allowed disabled:opacity-60"
      :class="open ? 'text-tautan' : ''"
      :disabled="disabled"
      aria-label="Pilih emoji"
      title="Emoji"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="open ? panelId : undefined"
      @mousedown.prevent
      @click="toggle"
    >
      <AppIcon :icon="FaceSatisfied" />
    </button>
    <div
      v-if="open"
      :id="panelId"
      ref="panel"
      data-emoji-panel
      class="fixed z-30 max-h-72 w-72 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border border-garis bg-permukaan p-2 shadow-xl"
      :style="{ left: `${placement.left}px`, bottom: `${placement.bottom}px` }"
      @keydown="onPanelKey"
    >
      <section
        v-for="group in chatEmojis"
        :key="group.label"
        :aria-label="group.label"
      >
        <h3 class="px-1 pb-1 pt-1.5 text-xs font-medium text-teks-lembut">
          {{ group.label }}
        </h3>
        <div class="grid grid-cols-[repeat(6,2.75rem)]">
          <button
            v-for="item in group.items"
            :key="item.emoji"
            type="button"
            class="inline-flex size-11 items-center justify-center rounded-md text-2xl hover:bg-permukaan-2"
            :aria-label="item.name"
            :title="item.name"
            @mousedown.prevent
            @click="choose(item.emoji, $event)"
          >
            {{ item.emoji }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>
