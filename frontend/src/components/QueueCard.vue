<script setup>
import { onMounted, ref } from 'vue';
import { formatNumber } from '../lib/format';
import BaseButton from './BaseButton.vue';
import StateMessage from './StateMessage.vue';

// Satu antrean di beranda: judul, jumlah, tautan ke daftar lengkap, dan empat keadaan data.
// `load` mengembalikan { items, total }; isi tiap baris lewat slot `item`. `loaded` membawa total untuk ringkasan beranda.
const props = defineProps({
  title: { type: String, required: true },
  load: { type: Function, required: true },
  to: { type: Object, default: null },
  linkLabel: { type: String, default: 'Lihat semua' },
  loadingMessage: { type: String, required: true },
  emptyMessage: { type: String, required: true },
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
</script>

<template>
  <section
    :aria-label="title"
    class="min-w-0 rounded-lg border border-garis bg-permukaan"
  >
    <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-garis px-4 py-3 md:px-6">
      <h2 class="text-lg font-semibold">
        {{ title }}
        <span
          v-if="state.status === 'ready' && state.total"
          class="font-normal tabular-nums text-teks-lembut"
        >({{ formatNumber(state.total) }})</span>
      </h2>
      <RouterLink
        v-if="to && state.status === 'ready' && state.total"
        :to="to"
        class="inline-flex h-11 items-center text-sm text-primer underline-offset-2 hover:underline"
      >
        {{ linkLabel }}
      </RouterLink>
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
    <p
      v-else-if="!state.items.length"
      class="px-4 py-4 text-sm text-teks-lembut md:px-6"
    >
      {{ emptyMessage }}
    </p>
    <ul
      v-else
      class="divide-y divide-garis"
    >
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
  </section>
</template>
