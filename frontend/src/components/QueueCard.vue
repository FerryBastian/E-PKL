<script setup>
import { computed, onMounted, ref } from 'vue';
import CheckmarkFilled from '@carbon/icons/es/checkmark--filled/20';
import { formatNumber } from '../lib/format';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';
import StateMessage from './StateMessage.vue';

// Satu antrean di beranda: judul, jumlah, tautan ke daftar lengkap, dan empat keadaan data.
// `load` mengembalikan { items, total }; isi tiap baris lewat slot `item`. `loaded` membawa total untuk ringkasan beranda.
// Kepala kartu berwarna menurut makna antrean (warna.md bagian 3): warn = menunggu tindakan, info = sedang berjalan,
// bahaya = gagal, netral = belum dimulai. Antrean kosong menjadi kartu ringkas berwarna sukses dan pindah ke akhir grid;
// seluruh kartunya berlatar sukses supaya tetap utuh bila diregangkan setinggi kartu di sebelahnya.
const props = defineProps({
  title: { type: String, required: true },
  load: { type: Function, required: true },
  to: { type: Object, default: null },
  linkLabel: { type: String, default: 'Lihat semua' },
  loadingMessage: { type: String, required: true },
  emptyMessage: { type: String, required: true },
  tone: { type: String, default: 'warn', validator: (v) => ['warn', 'info', 'bahaya', 'netral'].includes(v) },
  // Ikon menu tujuan antrean (lib/navigation.js), supaya kartu dan sidebar memakai tanda yang sama.
  icon: { type: Object, required: true },
});
const emit = defineEmits(['loaded']);

const state = ref({ status: 'loading', items: [], total: 0 });
async function run() {
  state.value = { ...state.value, status: 'loading' };
  try {
    const { items, total } = await props.load();
    state.value = { status: 'ready', items, total };
    emit('loaded', total);
  } catch {
    state.value = { status: 'error', items: [], total: 0 };
  }
}
onMounted(run);

const TONES = {
  warn: { head: 'bg-warn-latar', text: 'text-warn' },
  info: { head: 'bg-info-latar', text: 'text-info' },
  bahaya: { head: 'bg-bahaya-latar', text: 'text-bahaya' },
  netral: { head: 'bg-permukaan-2', text: 'text-teks-lembut' },
};
const empty = computed(() => state.value.status === 'ready' && !state.value.items.length);
const look = computed(() => {
  if (empty.value) return { head: 'bg-sukses-latar', text: 'text-sukses' };
  if (state.value.status !== 'ready') return { head: 'bg-permukaan-2', text: 'text-teks-lembut' };
  return TONES[props.tone];
});
</script>

<template>
  <section
    :aria-label="title"
    class="flex min-w-0 flex-col overflow-hidden rounded-lg border border-garis"
    :class="empty ? 'order-last bg-sukses-latar' : 'bg-permukaan'"
  >
    <div
      class="flex items-center gap-3 px-4 py-4 md:gap-4 md:px-6"
      :class="look.head"
    >
      <span
        class="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-permukaan"
        :class="look.text"
        aria-hidden="true"
      >
        <AppIcon :icon="empty ? CheckmarkFilled : icon" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-base font-semibold leading-snug md:text-lg">
          {{ title }}
          <span
            v-if="state.status === 'ready' && state.total"
            class="sr-only"
          >({{ formatNumber(state.total) }})</span>
        </h2>
        <p
          v-if="empty"
          class="mt-0.5 text-sm text-teks-lembut"
        >
          {{ emptyMessage }}
        </p>
      </div>
      <span
        v-if="state.status === 'ready' && state.total"
        class="shrink-0 text-3xl font-semibold tabular-nums leading-none"
        :class="look.text"
        aria-hidden="true"
      >{{ formatNumber(state.total) }}</span>
    </div>

    <StateMessage
      v-if="state.status === 'loading'"
      kind="loading"
      :message="loadingMessage"
    />
    <StateMessage
      v-else-if="state.status === 'error'"
      kind="error"
      message="Daftar tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="run"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <template v-else-if="!empty">
      <ul class="divide-y divide-garis border-t border-garis">
        <li
          v-for="item in state.items"
          :key="item.id"
        >
          <slot
            name="item"
            :item="item"
          />
        </li>
      </ul>
      <!-- Kaki menempel di dasar kartu, sehingga dua kartu bersebelahan sama tinggi dan tautannya sejajar. -->
      <div
        v-if="to || state.total > state.items.length"
        class="mt-auto flex flex-wrap items-center justify-between gap-x-4 border-t border-garis px-4 md:px-6"
      >
        <span
          v-if="state.total > state.items.length"
          class="py-3 text-sm tabular-nums text-teks-samar"
        >{{ state.items.length }} dari {{ formatNumber(state.total) }} ditampilkan</span>
        <RouterLink
          v-if="to"
          :to="to"
          class="ml-auto inline-flex h-11 items-center text-sm font-medium text-primer underline-offset-2 hover:underline"
        >
          {{ linkLabel }}
        </RouterLink>
      </div>
    </template>
  </section>
</template>
