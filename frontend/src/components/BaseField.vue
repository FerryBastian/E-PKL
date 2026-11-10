<script setup>
import { computed, useId } from 'vue';
import ErrorFilled from '@carbon/icons/es/error--filled/16';
import AppIcon from './AppIcon';

const props = defineProps({
  label: { type: String, required: true },
  id: { type: String, default: '' },
  hint: { type: String, default: '' },
  error: { type: String, default: '' },
  optional: { type: Boolean, default: false },
  // Label hanya untuk pembaca layar, mis. filter di baris pencarian yang isiannya sudah bertuliskan "Semua divisi".
  hideLabel: { type: Boolean, default: false },
});

const autoId = useId();
const fieldId = computed(() => props.id || autoId);
const hintId = computed(() => `${fieldId.value}-petunjuk`);
const errorId = computed(() => `${fieldId.value}-error`);
const describedBy = computed(() => [props.error ? errorId.value : '', props.hint ? hintId.value : ''].filter(Boolean).join(' ') || undefined);
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label
      :for="fieldId"
      :class="hideLabel ? 'sr-only' : 'text-sm font-medium text-teks-lembut'"
    >
      {{ label }}<span
        v-if="optional"
        class="font-normal"
      > (opsional)</span>
    </label>
    <div>
      <slot
        :id="fieldId"
        :described-by="describedBy"
        :invalid="Boolean(error)"
      />
      <p
        v-if="error"
        :id="errorId"
        class="mt-1 flex items-start gap-1.5 text-sm text-bahaya"
      >
        <AppIcon
          :icon="ErrorFilled"
          class="mt-0.5"
        />
        <span>{{ error }}</span>
      </p>
      <p
        v-if="hint"
        :id="hintId"
        class="mt-1 text-sm text-teks-samar"
      >
        {{ hint }}
      </p>
    </div>
  </div>
</template>
