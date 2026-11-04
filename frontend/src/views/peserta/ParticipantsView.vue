<script setup>
import { computed, onMounted, ref } from 'vue';
import { listParticipantGroups, listParticipants } from '../../api/participants';
import { listDivisions } from '../../api/references';
import { listSchools } from '../../api/schools';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import ViewToggle from '../../components/ViewToggle.vue';
import { statusLabel } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';
import ParticipantCohort from './ParticipantCohort.vue';
import ParticipantRows from './ParticipantRows.vue';

// Bawaan per angkatan (tanggal masuk): data dan dokumen harus lengkap sebelum hari pertama, jadi angkatan terdekat di
// atas. "Semua peserta" adalah daftar datar lama, urut peserta terbaru.
const { filters, list, pageCount, offset, load, apply } = useUrlList(
  ({ view, status, divisionId, schoolId, dokumen, search, page, limit }) => (view === 'semua'
    ? listParticipants({ status, divisionId, schoolId, dokumen, search, page, limit, sort: '-createdAt' })
    : listParticipantGroups({ status, divisionId, schoolId, dokumen, search, page, limit })),
  { params: { view: 'tampilan', status: 'status', divisionId: 'divisi', schoolId: 'sekolah', dokumen: 'dokumen', search: 'cari' } },
);
const grouped = computed(() => filters.value.view !== 'semua');
const views = [{ value: '', label: 'Per angkatan' }, { value: 'semua', label: 'Semua peserta' }];
const filterKeys = ['status', 'divisionId', 'schoolId', 'dokumen', 'search'];
const hasFilter = computed(() => filterKeys.some((key) => filters.value[key]));
const panelKeys = ['divisionId', 'schoolId', 'dokumen'];
const clearPanel = () => apply(Object.fromEntries(panelKeys.map((key) => [key, ''])));
const clear = () => apply(Object.fromEntries(filterKeys.map((key) => [key, ''])));
// Kelompok yang terbuka tetap terpasang saat daftar dimuat ulang diam-diam setelah modal detail ditutup.
const refreshKey = ref(0);
function refresh() {
  refreshKey.value += 1;
  load({ quiet: true });
}
const statusOptions = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan'].map((v) => ({ value: v, label: statusLabel(v) }));
const options = ref({ divisions: [], schools: [] });
onMounted(async () => {
  try {
    const [divisions, schools] = await Promise.all([listDivisions(), listSchools({ limit: 100, sort: 'name' })]);
    options.value = {
      divisions: divisions.items.map((dv) => ({ value: String(dv.id), label: dv.name })),
      schools: schools.items.map((s) => ({ value: String(s.id), label: s.name })),
    };
  } catch {
    // Filter tanpa pilihan tetap bisa dipakai lewat pencarian.
  }
});
const labelIn = (items, value, fallback) => items.find((o) => o.value === value)?.label ?? fallback;
const activeFilters = computed(() => [
  filters.value.divisionId && { key: 'divisionId', label: labelIn(options.value.divisions, filters.value.divisionId, 'Divisi terpilih') },
  filters.value.schoolId && { key: 'schoolId', label: labelIn(options.value.schools, filters.value.schoolId, 'Sekolah terpilih') },
  filters.value.dokumen && { key: 'dokumen', label: 'Dokumen menunggu verifikasi' },
].filter(Boolean));
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <section
      aria-label="Master Data PKL"
      class="rounded-lg border border-garis bg-permukaan"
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
        search-label="Cari nama, kode peserta, atau NISN"
        :active="activeFilters"
        @update:search="apply({ search: $event })"
        @remove="apply({ [$event]: '' })"
        @clear="clearPanel"
      >
        <template #end>
          <ViewToggle
            :model-value="filters.view"
            :options="views"
            @update:model-value="apply({ view: $event })"
          />
        </template>
        <BaseField
          v-slot="field"
          label="Divisi"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.divisionId"
            :options="[{ value: '', label: 'Semua divisi' }, ...options.divisions]"
            @update:model-value="apply({ divisionId: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Sekolah"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.schoolId"
            :options="[{ value: '', label: 'Semua sekolah' }, ...options.schools]"
            @update:model-value="apply({ schoolId: $event })"
          />
        </BaseField>
        <label class="flex min-h-11 items-center gap-3 self-end text-base text-teks sm:col-span-2">
          <input
            type="checkbox"
            class="size-4 rounded-sm accent-tautan"
            :checked="filters.dokumen === 'menunggu'"
            @change="apply({ dokumen: $event.target.checked ? 'menunggu' : '' })"
          >
          Hanya peserta dengan dokumen menunggu verifikasi
        </label>
      </ListToolbar>
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        :message="grouped ? 'Memuat angkatan peserta…' : 'Memuat Master Data…'"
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
        :message="hasFilter ? 'Tidak ada peserta yang cocok dengan filter ini.' : 'Belum ada peserta. Peserta tercatat di sini saat pelamar diterima di Seleksi pelamar.'"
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
            :key="g.tanggalMasuk"
          >
            <ParticipantCohort
              :group="g"
              :filters="filters"
              :default-open="i === 0 && filters.page === 1"
              :refresh-key="refreshKey"
            />
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :total="list.total"
          noun="angkatan"
          @go="apply({ page: $event })"
        />
      </template>
      <template v-else>
        <ParticipantRows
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
      list="peserta"
      @closed="refresh"
    />
  </div>
</template>
