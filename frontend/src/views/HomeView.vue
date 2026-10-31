<script setup>
import { onMounted, ref } from 'vue';
import { listOutbox } from '../api/notifications';
import BaseButton from '../components/BaseButton.vue';
import StateMessage from '../components/StateMessage.vue';
import { formatDateTime, formatNumber } from '../lib/format';
import { useAuthStore } from '../stores/auth';

// Beranda menjawab "apa yang menunggu saya?" (DESIGN.md bagian 5). Di Fase 0 baru antrean notifikasi gagal yang punya data.
const auth = useAuthStore();
const canSeeOutbox = auth.hasRole('admin', 'hrd');

const failed = ref({ state: 'loading', items: [], total: 0 });

async function loadFailed() {
  failed.value = { ...failed.value, state: 'loading' };
  try {
    const { items, meta } = await listOutbox({ status: 'failed', limit: 5, sort: '-updatedAt' });
    failed.value = { state: 'ready', items, total: meta.total };
  } catch {
    failed.value = { state: 'error', items: [], total: 0 };
  }
}

onMounted(() => {
  if (canSeeOutbox) loadFailed();
});
</script>

<template>
  <div class="flex max-w-4xl flex-col gap-4 lg:gap-6">
    <p class="text-base text-teks-lembut">
      Halo, {{ auth.user.name }}.
    </p>

    <section
      v-if="canSeeOutbox"
      aria-labelledby="judul-notifikasi-gagal"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-garis px-4 py-3 md:px-6">
        <h2
          id="judul-notifikasi-gagal"
          class="text-lg font-semibold"
        >
          Notifikasi gagal
          <span
            v-if="failed.state === 'ready' && failed.total"
            class="font-normal tabular-nums text-teks-lembut"
          >({{ formatNumber(failed.total) }})</span>
        </h2>
        <RouterLink
          v-if="failed.state === 'ready' && failed.total"
          :to="{ name: 'notifikasi', query: { status: 'failed' } }"
          class="inline-flex h-11 items-center text-sm text-primer underline-offset-2 hover:underline"
        >
          Buka di Notifikasi
        </RouterLink>
      </div>

      <StateMessage
        v-if="failed.state === 'loading'"
        kind="loading"
        message="Memuat notifikasi gagal…"
      />
      <StateMessage
        v-else-if="failed.state === 'error'"
        kind="error"
        message="Daftar tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="loadFailed"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
      <StateMessage
        v-else-if="!failed.items.length"
        kind="empty"
        message="Tidak ada notifikasi gagal. Email yang sudah masuk antrean terkirim atau masih menunggu giliran."
      />
      <ul
        v-else
        class="divide-y divide-garis"
      >
        <li
          v-for="item in failed.items"
          :key="item.id"
          class="flex flex-col gap-0.5 px-4 py-3 md:px-6"
        >
          <span class="text-sm font-medium text-teks">{{ item.subject }}</span>
          <span class="break-all text-sm text-teks-lembut">{{ item.recipient }}</span>
          <span class="text-xs tabular-nums text-teks-samar">Terakhir dicoba {{ formatDateTime(item.updatedAt) }}</span>
        </li>
      </ul>
    </section>

    <section
      v-else
      class="rounded-lg border border-garis bg-permukaan p-4 md:p-6"
    >
      <p class="max-w-prose text-base text-teks-lembut">
        <template v-if="auth.user.role === 'divisi'">
          Pengajuan yang perlu direvisi, peserta yang akan selesai, dan perpanjangan yang menunggu persetujuan akan muncul di sini setelah fitur pengajuan kebutuhan tersedia.
        </template>
        <template v-else>
          Status pengajuan PKL sekolah Anda akan muncul di sini setelah fitur pendaftaran tersedia.
        </template>
      </p>
    </section>
  </div>
</template>
