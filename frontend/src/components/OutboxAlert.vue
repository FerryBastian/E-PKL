<script setup>
import { watch } from 'vue';
import { useRoute } from 'vue-router';
import Email from '@carbon/icons/es/email/20';
import { formatNumber } from '../lib/format';
import { useOutboxStore } from '../stores/outbox';
import AppIcon from './AppIcon';

// Penanda di header untuk admin dan HRD: muncul hanya bila ada pesan keluar (email/DBIS) yang gagal terkirim, dan
// menaut ke halaman Pesan keluar yang sudah tersaring. Bukan kotak masuk; notifikasi ke staf tetap lewat email dan DBIS.
const route = useRoute();
const outbox = useOutboxStore();
watch(() => route.name, outbox.refresh, { immediate: true });
</script>

<template>
  <RouterLink
    v-if="outbox.failed"
    :to="{ name: 'pesan-keluar', query: { status: 'failed' } }"
    class="relative inline-flex size-11 shrink-0 items-center justify-center rounded-md text-teks hover:bg-permukaan-2"
    :aria-label="`${formatNumber(outbox.failed)} pesan keluar gagal terkirim. Buka Pesan keluar.`"
    :title="`${formatNumber(outbox.failed)} pesan keluar gagal terkirim`"
  >
    <AppIcon :icon="Email" />
    <span
      class="absolute right-0.5 top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-bahaya px-1 text-xs font-semibold tabular-nums text-di-primer"
      aria-hidden="true"
    >{{ outbox.failed > 99 ? '99+' : outbox.failed }}</span>
  </RouterLink>
</template>
