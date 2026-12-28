<script setup>
import { computed } from 'vue';
import Checkmark from '@carbon/icons/es/checkmark/16';
import Close from '@carbon/icons/es/close/16';
import AppIcon from './AppIcon';

// Jejak Tahap (DESIGN.md bagian 2). `steps` diambil dari state machine, `current` adalah key tahap sekarang.
// Jika `stopped` diisi (mis. Ditolak), tahap `current` dianggap tahap terakhir yang dicapai dan alur berhenti di situ.
const props = defineProps({
  steps: { type: Array, required: true },
  current: { type: String, required: true },
  stopped: { type: Object, default: null },
  label: { type: String, default: 'Jejak tahap' },
});

const items = computed(() => {
  const index = props.steps.findIndex((step) => step.key === props.current);
  if (props.stopped) {
    return [
      ...props.steps.slice(0, index + 1).map((step) => ({ ...step, state: 'done' })),
      { key: 'berhenti', label: props.stopped.label, reason: props.stopped.reason, state: 'stopped' },
    ];
  }
  return props.steps.map((step, i) => ({ ...step, state: i < index ? 'done' : i === index ? 'current' : 'upcoming' }));
});

const markerClasses = {
  done: 'border-garis-kuat bg-permukaan text-teks-lembut',
  current: 'border-tautan bg-primer text-di-primer',
  upcoming: 'border-garis-kuat bg-permukaan',
  stopped: 'border-bahaya bg-bahaya text-di-bahaya',
};
const labelClasses = {
  done: 'text-teks-lembut',
  current: 'font-semibold text-teks',
  upcoming: 'text-teks-samar',
  stopped: 'font-semibold text-bahaya',
};
</script>

<template>
  <ol
    :aria-label="label"
    class="flex flex-col gap-0 md:flex-row md:gap-2"
  >
    <li
      v-for="(item, i) in items"
      :key="item.key"
      :aria-current="item.state === 'current' || item.state === 'stopped' ? 'step' : undefined"
      class="relative flex gap-3 pb-5 last:pb-0 md:flex-1 md:flex-col md:gap-2 md:pb-0"
    >
      <span
        v-if="i < items.length - 1"
        aria-hidden="true"
        class="absolute left-[0.6875rem] top-6 h-[calc(100%-1.5rem)] w-px bg-garis-kuat md:left-6 md:right-0 md:top-[0.6875rem] md:h-px md:w-auto"
      />
      <span
        class="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2"
        :class="markerClasses[item.state]"
        aria-hidden="true"
      >
        <AppIcon
          v-if="item.state === 'done'"
          :icon="Checkmark"
        />
        <AppIcon
          v-else-if="item.state === 'stopped'"
          :icon="Close"
        />
      </span>
      <span class="flex flex-col gap-0.5 pt-0.5 text-sm md:pt-0 md:pr-2">
        <span :class="labelClasses[item.state]">
          {{ item.label }}<span class="sr-only">{{ { done: ' (selesai)', current: ' (tahap sekarang)', upcoming: ' (belum)', stopped: ' (berhenti)' }[item.state] }}</span>
        </span>
        <span
          v-if="item.reason"
          class="text-teks-lembut"
        >{{ item.reason }}</span>
      </span>
    </li>
  </ol>
</template>
