<script setup>
import { computed, ref } from 'vue';
import { listEvaluationGroups, listEvaluations } from '../../api/evaluations';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import ViewToggle from '../../components/ViewToggle.vue';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import EvaluationDivision from './EvaluationDivision.vue';
import EvaluationRows from './EvaluationRows.vue';

// Penilaian akhir dan sertifikat (workflow bagian 11). Peserta masuk daftar sejak 14 hari sebelum tanggal selesai.
// Divisi mengisi nilai peserta divisinya; HRD memverifikasi lalu sertifikat terbit, atau mengembalikan untuk diperbaiki.
const auth = useAuthStore();
const isDivisi = auth.hasRole('divisi');
// HRD dan admin melihat per divisi secara bawaan, supaya terlihat divisi mana yang menunggu verifikasi atau belum
// menilai. Akun Divisi hanya punya satu divisi, jadi tetap daftar biasa.
const { filters, list, pageCount, offset, load, apply } = useUrlList(
  ({ view, status, search, page, limit, sort }) => (isDivisi || view === 'semua'
    ? listEvaluations({ status, search, page, limit, sort })
    : listEvaluationGroups({ status, search, page, limit })),
  { params: { view: 'tampilan', status: 'status', search: 'cari' }, sort: 'tanggalSelesai' },
);
const grouped = computed(() => !isDivisi && filters.value.view !== 'semua');
const views = [{ value: '', label: 'Per divisi' }, { value: 'semua', label: 'Semua peserta' }];
const hasFilter = computed(() => Boolean(filters.value.status || filters.value.search));
const searchText = ref(filters.value.search);
function clear() {
  searchText.value = '';
  apply({ status: '', search: '' });
}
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
const intro = isDivisi
  ? 'Peserta divisi Anda yang selesai dalam 14 hari atau sudah selesai. Isi nilai akhirnya supaya HRD bisa menerbitkan sertifikat.'
  : 'Nilai akhir dari Divisi, dikelompokkan per divisi. Periksa nilainya lalu verifikasi untuk menerbitkan sertifikat (bisa beberapa sekaligus), atau kembalikan bila perlu diperbaiki.';
const emptyMessage = computed(() => (hasFilter.value
  ? 'Tidak ada peserta yang cocok dengan filter ini.'
  : 'Belum ada peserta yang perlu dinilai. Peserta muncul di sini 14 hari sebelum tanggal selesai PKL.'));
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro :description="intro" />

    <section
      aria-label="Penilaian peserta"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <div class="flex flex-wrap items-center justify-between gap-x-4 border-b border-garis">
        <StatusTabs
          :model-value="filters.status"
          :options="statusOptions"
          :counts="list.meta?.statusCounts"
          label="Tampilkan penilaian"
          class="min-w-0"
          @update:model-value="apply({ status: $event })"
        />
        <ViewToggle
          v-if="!isDivisi"
          :model-value="filters.view"
          :options="views"
          @update:model-value="apply({ view: $event })"
        />
      </div>
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:items-end md:px-6"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          label="Cari nama atau kode peserta"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
              class="sm:w-72"
            />
            <BaseButton
              type="submit"
              variant="secondary"
            >
              Cari
            </BaseButton>
          </div>
        </BaseField>
      </form>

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
          :total="list.total"
          noun="divisi"
          @go="apply({ page: $event })"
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
          :total="list.total"
          noun="peserta"
          @go="apply({ page: $event })"
        />
      </template>
    </section>
    <DetailOutlet
      list="penilaian"
      @closed="refresh"
    />
  </div>
</template>
