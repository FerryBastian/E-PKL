<script setup>
import { computed, ref } from 'vue';
import { listEvaluationGroups, listEvaluations } from '../../api/evaluations';
import BaseButton from '../../components/BaseButton.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import ViewToggle from '../../components/ViewToggle.vue';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import AspectSettingsDialog from './AspectSettingsDialog.vue';
import EvaluationDivision from './EvaluationDivision.vue';
import EvaluationRows from './EvaluationRows.vue';

// Penilaian akhir dan sertifikat (workflow bagian 11). Peserta masuk daftar sejak H-n tanggal selesai; n dari pengaturan
// dan dikirim API di meta.hariSebelumSelesai.
// Divisi mengisi nilai peserta divisinya; HRD memverifikasi lalu sertifikat terbit, atau mengembalikan untuk diperbaiki.
const auth = useAuthStore();
const isDivisi = auth.hasRole('divisi');
// HRD dan admin melihat per divisi secara bawaan, supaya terlihat divisi mana yang menunggu verifikasi atau belum
// menilai. Akun Divisi hanya punya satu divisi, jadi tetap daftar biasa.
const { filters, perPage, pageSizes, setPerPage, list, pageCount, offset, load, apply } = useUrlList(
  ({ view, status, search, page, limit, sort }) => (isDivisi || view === 'semua'
    ? listEvaluations({ status, search, page, limit, sort })
    : listEvaluationGroups({ status, search, page, limit })),
  { params: { view: 'tampilan', status: 'status', search: 'cari' }, sort: 'tanggalSelesai' },
);
const grouped = computed(() => !isDivisi && filters.value.view !== 'semua');
// Kompetensi penilaian per divisi dan workshop (review klien butir 11): HRD dan admin untuk semua divisi, akun Divisi
// untuk divisinya sendiri (permintaan pengguna 2026-11-10).
const canManageAspects = auth.hasRole('admin', 'hrd', 'divisi');
const aspectDialog = ref(false);
const views = [{ value: '', label: 'Per divisi' }, { value: 'semua', label: 'Semua peserta' }];
const hasFilter = computed(() => Boolean(filters.value.status || filters.value.search));
const clear = () => apply({ status: '', search: '' });
const refreshKey = ref(0);
function refresh() {
  refreshKey.value += 1;
  load({ quiet: true });
}
const statusOptions = [
  { value: 'belum_dinilai', label: 'Belum Dinilai' },
  { value: 'menunggu_verifikasi', label: 'Menunggu Verifikasi' },
  { value: 'perlu_perbaikan', label: 'Perlu Perbaikan' },
  { value: 'siap_diunduh', label: 'Siap Diunduh' },
];
const days = computed(() => list.value.meta?.hariSebelumSelesai);
const emptyMessage = computed(() => {
  if (hasFilter.value) return 'Tidak ada peserta yang cocok dengan filter ini.';
  const when = days.value ? `${days.value} hari sebelum tanggal selesai PKL` : 'menjelang tanggal selesai PKL';
  return `Belum ada peserta yang perlu dinilai. Peserta muncul di sini ${when}.`;
});
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <section
      aria-label="Penilaian peserta"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StatusTabs
        :model-value="filters.status"
        :options="statusOptions"
        :counts="list.meta?.statusCounts"
        label="Tampilkan penilaian"
        class="border-b border-garis"
        @update:model-value="apply({ status: $event })"
      />
      <ListToolbar
        :search="filters.search"
        search-label="Cari nama atau kode peserta"
        @update:search="apply({ search: $event })"
      >
        <template #end>
          <BaseButton
            v-if="canManageAspects"
            variant="secondary"
            class="shrink-0 whitespace-nowrap"
            @click="aspectDialog = true"
          >
            Kompetensi penilaian
          </BaseButton>
          <ViewToggle
            v-if="!isDivisi"
            :model-value="filters.view"
            :options="views"
            @update:model-value="apply({ view: $event })"
          />
        </template>
      </ListToolbar>

      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat penilaian…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar penilaian tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
      </StateMessage>
      <template v-else-if="grouped">
        <ul class="divide-y divide-garis">
          <li
            v-for="(g, i) in list.items"
            :key="g.division.id"
          >
            <EvaluationDivision
              :group="g"
              :filters="filters"
              :default-open="i === 0 && filters.page === 1"
              :refresh-key="refreshKey"
              @changed="refresh"
            />
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :per-page="perPage"
          :page-sizes="pageSizes"
          :total="list.total"
          noun="divisi"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
      </template>
      <template v-else>
        <EvaluationRows
          :items="list.items"
          :offset="offset"
        />
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :per-page="perPage"
          :page-sizes="pageSizes"
          :total="list.total"
          noun="peserta"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
      </template>
    </section>
    <DetailOutlet
      list="penilaian"
      @closed="refresh"
    />
    <AspectSettingsDialog v-model:open="aspectDialog" />
  </div>
</template>
