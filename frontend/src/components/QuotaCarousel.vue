<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ChevronLeft from '@carbon/icons/es/chevron--left/20';
import ChevronRight from '@carbon/icons/es/chevron--right/20';
import Pause from '@carbon/icons/es/pause/20';
import Play from '@carbon/icons/es/play/20';
import AppIcon from './AppIcon';
import QuotaCard from './QuotaCard.vue';

// Slider lowongan di beranda publik (DESIGN.md bagian 5 dan pengecualian di bagian 8). Satu kartu per tampilan di HP,
// dua mulai 768px, tiga mulai 1280px; bisa digeser jari karena memakai scroll-snap bawaan browser.
// Berpindah sendiri tiap 4 detik dengan pengaman WCAG 2.2.2: ada tombol Jeda, berhenti saat kursor di atasnya atau
// fokus keyboard di dalamnya, dan tidak bergerak sendiri bila pengguna memilih kurangi gerak.
const props = defineProps({
  items: { type: Array, required: true },
  description: { type: Function, default: () => null },
});
defineEmits(['apply']);

const INTERVAL_MS = 4000;
const track = ref(null);
const perView = ref(1);
const page = ref(0);
const pageCount = computed(() => Math.max(1, Math.ceil(props.items.length / perView.value)));
const firstShown = computed(() => Math.min(page.value * perView.value + 1, props.items.length));
const lastShown = computed(() => Math.min((page.value + 1) * perView.value, props.items.length));
const rangeLabel = computed(() => (firstShown.value === lastShown.value ? `${firstShown.value}` : `${firstShown.value}–${lastShown.value}`));
// Titik halaman hanya bila jumlahnya masih muat satu baris di HP; selebihnya cukup penanda angka.
const MAX_DOTS = 7;

const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Dijeda pengguna lewat tombol (bertahan) atau sementara karena kursor/fokus di dalam slider.
const pausedByUser = ref(reducedMotion);
const hovering = ref(false);
const focusWithin = ref(false);
const playing = computed(() => !pausedByUser.value && !hovering.value && !focusWithin.value && pageCount.value > 1);

function measure() {
  const el = track.value;
  const first = el?.firstElementChild;
  if (!el || !first) return;
  const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
  perView.value = Math.max(1, Math.round((el.clientWidth + gap) / (first.getBoundingClientRect().width + gap)));
  page.value = Math.min(page.value, pageCount.value - 1);
}

function goTo(target) {
  const el = track.value;
  if (!el) return;
  const next = (target + pageCount.value) % pageCount.value;
  const card = el.children[next * perView.value];
  page.value = next;
  el.scrollTo({ left: card ? card.offsetLeft - el.offsetLeft : 0, behavior: reducedMotion ? 'auto' : 'smooth' });
}

// Halaman aktif mengikuti posisi gulir, termasuk saat digeser dengan jari.
let frame = 0;
function onScroll() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const el = track.value;
    if (!el) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    page.value = atEnd ? pageCount.value - 1 : Math.round(el.scrollLeft / el.clientWidth);
  });
}

let timer = null;
function schedule() {
  clearInterval(timer);
  timer = playing.value ? setInterval(() => goTo(page.value + 1), INTERVAL_MS) : null;
}
watch(playing, schedule);

let resizeObserver = null;
onMounted(async () => {
  await nextTick();
  measure();
  resizeObserver = new ResizeObserver(measure);
  resizeObserver.observe(track.value);
  schedule();
});
watch(() => props.items, async () => {
  await nextTick();
  measure();
  goTo(0);
  schedule();
});
onBeforeUnmount(() => {
  clearInterval(timer);
  cancelAnimationFrame(frame);
  resizeObserver?.disconnect();
});

function onFocusOut(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) focusWithin.value = false;
}
const controlClass = 'inline-flex size-11 items-center justify-center rounded-md border border-garis-kuat bg-permukaan text-teks hover:bg-permukaan-2';
</script>

<template>
  <section
    class="min-w-0"
    aria-roledescription="carousel"
    aria-label="Lowongan PKL yang dibuka"
    @mouseenter="hovering = true"
    @mouseleave="hovering = false"
    @focusin="focusWithin = true"
    @focusout="onFocusOut"
  >
    <div
      ref="track"
      class="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-1 [scrollbar-width:none] lg:gap-6 [&::-webkit-scrollbar]:hidden"
      :aria-live="playing ? 'off' : 'polite'"
      @scroll.passive="onScroll"
    >
      <div
        v-for="(quota, i) in items"
        :key="quota.id"
        role="group"
        aria-roledescription="slide"
        :aria-label="`${i + 1} dari ${items.length}`"
        class="flex shrink-0 basis-full snap-start md:basis-[calc((100%-1rem)/2)] lg:basis-[calc((100%-1.5rem)/2)] xl:basis-[calc((100%-3rem)/3)]"
      >
        <QuotaCard
          class="w-full"
          :quota="quota"
          :description="description(quota.division.name, quota.company?.kode)"
          @apply="$emit('apply', $event)"
        />
      </div>
    </div>

    <div
      v-if="pageCount > 1"
      class="mt-4 flex flex-wrap items-center gap-3 lg:mt-6"
    >
      <div class="flex items-center gap-2">
        <button
          type="button"
          :class="controlClass"
          aria-label="Lowongan sebelumnya"
          title="Sebelumnya"
          @click="goTo(page - 1)"
        >
          <AppIcon :icon="ChevronLeft" />
        </button>
        <button
          type="button"
          :class="controlClass"
          aria-label="Lowongan berikutnya"
          title="Berikutnya"
          @click="goTo(page + 1)"
        >
          <AppIcon :icon="ChevronRight" />
        </button>
        <button
          type="button"
          :class="controlClass"
          :aria-label="pausedByUser ? 'Putar slider otomatis' : 'Jeda slider otomatis'"
          :title="pausedByUser ? 'Putar' : 'Jeda'"
          @click="pausedByUser = !pausedByUser"
        >
          <AppIcon :icon="pausedByUser ? Play : Pause" />
        </button>
      </div>

      <div
        v-if="pageCount <= MAX_DOTS"
        class="flex items-center"
        role="group"
        aria-label="Pilih halaman lowongan"
      >
        <button
          v-for="n in pageCount"
          :key="n"
          type="button"
          class="group inline-flex h-11 w-6 items-center justify-center"
          :aria-label="`Halaman ${n} dari ${pageCount}`"
          :aria-current="n - 1 === page ? 'true' : undefined"
          @click="goTo(n - 1)"
        >
          <span
            class="block h-2 rounded-full transition-[width,background-color] duration-150"
            :class="n - 1 === page ? 'w-5 bg-tautan' : 'w-2 bg-garis-kuat group-hover:bg-teks-lembut'"
          />
        </button>
      </div>

      <p class="ml-auto text-sm tabular-nums text-teks-lembut">
        {{ rangeLabel }} dari {{ items.length }}
      </p>
    </div>
  </section>
</template>
