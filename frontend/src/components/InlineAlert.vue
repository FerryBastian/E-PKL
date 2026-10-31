<script setup>
import { computed } from 'vue';
import CheckmarkFilled from '@carbon/icons/es/checkmark--filled/20';
import ErrorFilled from '@carbon/icons/es/error--filled/20';
import InformationFilled from '@carbon/icons/es/information--filled/20';
import WarningFilled from '@carbon/icons/es/warning--filled/20';
import AppIcon from './AppIcon';

const props = defineProps({
  tone: { type: String, default: 'info', validator: (v) => ['info', 'sukses', 'warn', 'bahaya'].includes(v) },
  title: { type: String, default: '' },
});

const look = {
  info: { icon: InformationFilled, classes: 'bg-info-latar text-info' },
  sukses: { icon: CheckmarkFilled, classes: 'bg-sukses-latar text-sukses' },
  warn: { icon: WarningFilled, classes: 'bg-warn-latar text-warn' },
  bahaya: { icon: ErrorFilled, classes: 'bg-bahaya-latar text-bahaya' },
};
const current = computed(() => look[props.tone]);
</script>

<template>
  <div
    :role="tone === 'bahaya' ? 'alert' : 'status'"
    class="flex items-start gap-3 rounded-lg p-4 text-sm"
    :class="current.classes"
  >
    <AppIcon :icon="current.icon" />
    <div class="flex flex-col gap-1">
      <p
        v-if="title"
        class="font-medium"
      >
        {{ title }}
      </p>
      <div><slot /></div>
    </div>
  </div>
</template>
