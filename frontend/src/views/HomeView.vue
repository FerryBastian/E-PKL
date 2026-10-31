<script setup>
import { listOutbox } from '../api/notifications';
import { listRequests } from '../api/requests';
import { expiringMou } from '../api/schools';
import QueueCard from '../components/QueueCard.vue';
import { formatDate, formatDateTime } from '../lib/format';
import { useAuthStore } from '../stores/auth';

// Beranda menjawab "apa yang menunggu saya?" (DESIGN.md bagian 5). Antrean lain menyusul sesuai fase.
const auth = useAuthStore();
const isStaff = auth.hasRole('admin', 'hrd');
const isDivisi = auth.hasRole('divisi');

const requestsWith = (status, sort) => async () => {
  const { items, meta } = await listRequests({ status, limit: 5, sort });
  return { items, total: meta.total };
};
const loadExpiring = async () => {
  const items = await expiringMou(90);
  return { items, total: items.length };
};
const loadFailed = async () => {
  const { items, meta } = await listOutbox({ status: 'failed', limit: 5, sort: '-updatedAt' });
  return { items, total: meta.total };
};
const requestTitle = (r) => [r.division.name, r.workshop?.name].filter(Boolean).join(', ');
</script>

<template>
  <div class="flex max-w-4xl flex-col gap-4 lg:gap-6">
    <p class="text-base text-teks-lembut">
      Halo, {{ auth.user.name }}.
    </p>

    <template v-if="isStaff">
      <QueueCard
        title="Pengajuan kebutuhan menunggu review"
        :load="requestsWith('diajukan', 'submittedAt')"
        :to="{ name: 'kebutuhan', query: { status: 'diajukan' } }"
        loading-message="Memuat pengajuan yang menunggu review…"
        empty-message="Tidak ada pengajuan yang menunggu review."
      >
        <template #item="{ item }">
          <RouterLink
            :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
            class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
          >
            <span class="text-sm font-medium text-primer">{{ requestTitle(item) }}, {{ item.jumlah }} peserta</span>
            <span class="font-mono text-sm text-teks-lembut">{{ item.nomor }}</span>
          </RouterLink>
        </template>
      </QueueCard>

      <QueueCard
        title="Disetujui, kuota belum dibuka"
        :load="requestsWith('disetujui', 'updatedAt')"
        :to="{ name: 'kebutuhan', query: { status: 'disetujui' } }"
        loading-message="Memuat pengajuan yang sudah disetujui…"
        empty-message="Semua pengajuan yang disetujui sudah dibuka kuotanya."
      >
        <template #item="{ item }">
          <RouterLink
            :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
            class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
          >
            <span class="text-sm font-medium text-primer">{{ requestTitle(item) }}, {{ item.jumlah }} peserta</span>
            <span class="text-sm tabular-nums text-teks-lembut">Mulai {{ formatDate(item.periodeMulai) }}</span>
          </RouterLink>
        </template>
      </QueueCard>

      <QueueCard
        title="MOU berakhir dalam 90 hari"
        :load="loadExpiring"
        :to="{ name: 'sekolah', query: { mou: 'akan_berakhir' } }"
        link-label="Buka di Sekolah dan MOU"
        loading-message="Memuat MOU yang akan berakhir…"
        empty-message="Tidak ada MOU yang berakhir dalam 90 hari ke depan."
      >
        <template #item="{ item }">
          <RouterLink
            :to="{ name: 'sekolah-detail', params: { id: item.school.id } }"
            class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
          >
            <span class="text-sm font-medium text-primer">{{ item.school.name }}</span>
            <span class="text-sm tabular-nums text-teks-lembut">Berakhir {{ formatDate(item.tanggalBerakhir) }}, {{ item.sisaHari }} hari lagi</span>
          </RouterLink>
        </template>
      </QueueCard>

      <QueueCard
        title="Notifikasi gagal"
        :load="loadFailed"
        :to="{ name: 'notifikasi', query: { status: 'failed' } }"
        link-label="Buka di Notifikasi"
        loading-message="Memuat notifikasi gagal…"
        empty-message="Tidak ada notifikasi gagal. Email yang sudah masuk antrean terkirim atau masih menunggu giliran."
      >
        <template #item="{ item }">
          <div class="flex flex-col gap-0.5 px-4 py-3 md:px-6">
            <span class="text-sm font-medium text-teks">{{ item.subject }}</span>
            <span class="break-all text-sm text-teks-lembut">{{ item.recipient }}</span>
            <span class="text-xs tabular-nums text-teks-samar">Terakhir dicoba {{ formatDateTime(item.updatedAt) }}</span>
          </div>
        </template>
      </QueueCard>
    </template>

    <template v-else-if="isDivisi">
      <QueueCard
        title="Pengajuan perlu revisi"
        :load="requestsWith('perlu_revisi', '-updatedAt')"
        :to="{ name: 'kebutuhan', query: { status: 'perlu_revisi' } }"
        loading-message="Memuat pengajuan yang perlu direvisi…"
        empty-message="Tidak ada pengajuan yang perlu direvisi."
      >
        <template #item="{ item }">
          <RouterLink
            :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
            class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:px-6"
          >
            <span class="text-sm font-medium text-primer">{{ item.nomor }}, {{ item.jumlah }} peserta</span>
            <span class="line-clamp-2 text-sm text-teks-lembut">Catatan HRD: {{ item.reviewNote }}</span>
          </RouterLink>
        </template>
      </QueueCard>

      <QueueCard
        title="Draft belum diajukan"
        :load="requestsWith('draft', '-updatedAt')"
        :to="{ name: 'kebutuhan', query: { status: 'draft' } }"
        loading-message="Memuat draft pengajuan…"
        empty-message="Tidak ada draft. Pengajuan baru dibuat dari menu Kebutuhan PKL."
      >
        <template #item="{ item }">
          <RouterLink
            :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
            class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
          >
            <span class="text-sm font-medium text-primer">{{ requestTitle(item) }}, {{ item.jumlah }} peserta</span>
            <span class="text-sm tabular-nums text-teks-lembut">Diubah {{ formatDate(item.updatedAt) }}</span>
          </RouterLink>
        </template>
      </QueueCard>
      <p class="max-w-prose text-sm text-teks-lembut">
        Peserta yang akan selesai dan perpanjangan yang menunggu persetujuan akan muncul di sini setelah fitur penerimaan peserta tersedia.
      </p>
    </template>

    <section
      v-else
      class="rounded-lg border border-garis bg-permukaan p-4 md:p-6"
    >
      <p class="max-w-prose text-base text-teks-lembut">
        Status pengajuan PKL sekolah Anda akan muncul di sini setelah fitur pendaftaran tersedia.
      </p>
    </section>
  </div>
</template>
