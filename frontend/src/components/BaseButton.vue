<script setup>
import { computed } from 'vue';
import { buttonClasses } from './button-classes';

const props = defineProps({
  variant: { type: String, default: 'primary', validator: (v) => ['primary', 'secondary', 'danger', 'text'].includes(v) },
  type: { type: String, default: 'button' },
  loading: { type: Boolean, default: false },
  loadingText: { type: String, default: 'Memproses…' },
  disabled: { type: Boolean, default: false },
  compact: { type: Boolean, default: false },
  block: { type: Boolean, default: false },
});

const classes = computed(() => buttonClasses(props.variant, { compact: props.compact, block: props.block }));
</script>

<template>
  <button
    :type="type"
    :class="classes"
    :disabled="disabled || loading"
    :aria-busy="loading ? 'true' : undefined"
  >
    <template v-if="loading">
      {{ loadingText }}
    </template>
    <slot v-else />
  </button>
</template>
