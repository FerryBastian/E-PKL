<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { buttonClasses, buttonVariants } from './button-classes';

const props = defineProps({
  variant: { type: String, default: 'primary', validator: (v) => buttonVariants.includes(v) },
  type: { type: String, default: 'button' },
  loading: { type: Boolean, default: false },
  loadingText: { type: String, default: 'Memproses…' },
  disabled: { type: Boolean, default: false },
  compact: { type: Boolean, default: false },
  block: { type: Boolean, default: false },
});

const classes = computed(() => buttonClasses(props.variant, { compact: props.compact, block: props.block }));

// Morph saat memproses (permintaan pengguna 2026-12-29): kapsul menyusut menjadi lingkaran berisi spinner, lalu melebar
// kembali. Sisa lebarnya dijadikan margin, jadi tombol di sebelahnya tidak bergeser. Teks `loadingText` tetap ada untuk
// pembaca layar. Dengan prefers-reduced-motion tidak ada morph maupun spinner: teksnya yang tampil.
const still = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const morphing = computed(() => props.loading && !still);
const button = ref(null);
const shape = ref(null);
let timer = null;
let frame = null;
let rest = null;

const stop = () => {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
};
onBeforeUnmount(stop);

// flush `pre`: ukuran diambil selagi isi lama masih tampil.
watch(morphing, async (on) => {
  stop();
  const el = button.value;
  if (!el) return;
  if (!on) {
    if (!rest) return;
    shape.value = rest;
    timer = setTimeout(() => { shape.value = null; rest = null; }, 260);
    return;
  }
  const { offsetWidth: width, offsetHeight: height } = el;
  if (!width) return;
  // Tombol yang diklik lagi selagi masih melebar memakai ukuran asal yang sudah dicatat.
  if (!rest) {
    const { marginLeft, marginRight } = getComputedStyle(el);
    rest = { width: `${width}px`, height: `${height}px`, flex: '0 0 auto', marginLeft, marginRight };
  }
  shape.value = rest;
  await nextTick();
  frame = requestAnimationFrame(() => {
    const spare = (parseFloat(rest.width) - height) / 2;
    shape.value = {
      ...rest, width: `${height}px`, marginLeft: `${parseFloat(rest.marginLeft || 0) + spare}px`, marginRight: `${parseFloat(rest.marginRight || 0) + spare}px`,
    };
  });
});
</script>

<template>
  <button
    ref="button"
    :type="type"
    :class="[classes, { 'tombol-morph': shape, 'tombol-bulat': shape && morphing }]"
    :style="shape"
    :disabled="disabled || loading"
    :aria-busy="loading ? 'true' : undefined"
  >
    <template v-if="morphing">
      <span
        class="tombol-putar"
        aria-hidden="true"
      />
      <span class="sr-only">{{ loadingText }}</span>
    </template>
    <template v-else-if="loading">
      {{ loadingText }}
    </template>
    <slot v-else />
  </button>
</template>
