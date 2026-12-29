<script setup>
import { computed } from 'vue';
import { listRequests } from '../../api/requests';
import BaseButton from '../../components/BaseButton.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import { formatDate, formatPeriod } from '../../lib/format';
import { requestTypeLabels, statusLabel } from '../../lib/status';
import { useQueryDialog } from '../../lib/use-query-dialog';
import { useUrlList } from '../../lib/use-url-list';
import RequestFormDialog from './RequestFormDialog.vue';

// Kebutuhan PKL untuk akun Divisi: satu daftar baris dua tingkat di semua lebar layar. Workshop menjadi judul baris karena
// itulah pembeda antarpengajuan satu divisi; nomor, jumlah, jenis, dan periode di bawahnya. Urutan prioritas (permintaan
// pengguna 2026-11-14): yang masih berjalan di atas, yang Terpenuhi atau Ditolak di bawah. Dihitung di server.
const statusOptions = ['draft', 'diajukan', 'perlu_revisi', 'disetujui', 'ditolak', 'dibuka', 'terpenuhi'].map((value) => ({ value, label: statusLabel(value) }));
const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ status, search, page, limit, sort }) => listRequests({ status, search, page, limit, sort }),
  { params: { status: 'status', search: 'cari' }, sort: 'prioritas' },
);
const { open: formOpen } = useQueryDialog('baru');
const place = (r) => r.workshop?.name || 'Semua workshop';
const emptyMessage = computed(() => (hasFilter.value
  ? 'Tidak ada pengajuan yang cocok dengan filter ini.'
  : 'Belum ada pengajuan kebutuhan. Buat pengajuan pertama untuk divisi Anda.'));
</script>

<template>
  <PageIntro description="Program PKL dibuka HRD setelah pengajuan disetujui.">
    <BaseButton @click="formOpen = true">
      Ajukan kebutuhan
    </BaseButton>
  </PageIntro>

  <section
    aria-label="Daftar pengajuan kebutuhan"
    class="min-w-0 rounded-lg border border-garis bg-permukaan"
  >
    <StatusTabs
      :model-value="filters.status"
      :options="statusOptions"
      :counts="list.meta?.statusCounts"
      label="Saring menurut status"
      class="border-b border-garis"
      @update:model-value="apply({ status: $event })"
    />
    <ListToolbar
      :search="filters.search"
      search-label="Cari nomor atau workshop"
      :total="list.state === 'ready' ? list.total : null"
      noun="pengajuan"
      @update:search="apply({ search: $event })"
    />
    <StateMessage
      v-if="list.state === 'loading'"
      kind="loading"
      message="Memuat daftar pengajuan…"
    />
    <StateMessage
      v-else-if="list.state === 'error'"
      kind="error"
      message="Daftar tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <StateMessage
      v-else-if="!list.items.length"
      kind="empty"
      :message="emptyMessage"
    >
      <BaseButton
        v-if="hasFilter"
        variant="secondary"
        @click="clear"
      >
        Hapus filter
      </BaseButton>
      <BaseButton
        v-else
        @click="formOpen = true"
      >
        Ajukan kebutuhan
      </BaseButton>
    </StateMessage>
    <template v-else>
      <ul class="divide-y divide-garis">
        <li
          v-for="(r, i) in list.items"
          :key="r.id"
        >
          <RouterLink
            :to="{ name: 'kebutuhan-detail', params: { id: r.id } }"
            class="relative flex flex-col gap-2 py-4 pr-4 pl-12 hover:bg-permukaan-2 md:flex-row md:items-start md:justify-between md:gap-6 md:pr-6 md:pl-16"
          >
            <span
              class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar md:left-6"
              aria-hidden="true"
            >{{ offset + i + 1 }}</span>
            <span class="flex min-w-0 flex-col gap-0.5 max-md:order-2">
              <span class="text-base font-semibold text-tautan">{{ place(r) }}</span>
              <span class="text-sm text-teks-lembut">
                <span :class="{ 'font-mono': r.nomor }">{{ r.nomor || 'Belum bernomor' }}</span>, {{ r.jumlah }} peserta, {{ requestTypeLabels[r.jenis] }}
              </span>
              <span class="text-sm tabular-nums text-teks-lembut">
                {{ formatPeriod(r.periodeMulai, r.periodeSelesai) || 'Periode belum diisi' }}, diperbarui {{ formatDate(r.updatedAt) }}
              </span>
            </span>
            <span class="flex shrink-0 flex-col items-start gap-1 max-md:order-1 md:items-end">
              <StatusChip :value="r.status" />
              <span
                v-if="r.pendaftaranDitutup"
                class="text-sm text-teks-lembut"
              >Pendaftaran ditutup</span>
            </span>
          </RouterLink>
        </li>
      </ul>
      <ListPager
        :page="filters.page"
        :page-count="pageCount"
        :per-page="perPage"
        :page-sizes="pageSizes"
        :total="list.total"
        noun="pengajuan"
        @go="apply({ page: $event })"
        @size="setPerPage"
      />
    </template>
  </section>
  <RequestFormDialog
    v-model:open="formOpen"
    @saved="load"
  />
  <!-- Detail untuk Divisi tetap modal lebar; laci hanya untuk HRD (2026-12-29). -->
  <DetailOutlet
    list="kebutuhan"
    size="xl"
    @closed="load({ quiet: true })"
  />
</template>
