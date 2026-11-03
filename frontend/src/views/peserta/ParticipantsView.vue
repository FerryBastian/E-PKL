<script setup>
import { computed, onMounted, ref } from 'vue';
import { listParticipantGroups, listParticipants } from '../../api/participants';
import { listDivisions } from '../../api/references';
import { listSchools } from '../../api/schools';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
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
const searchText = ref(filters.value.search);
function clear() {
  searchText.value = '';
  apply(Object.fromEntries(filterKeys.map((key) => [key, ''])));
}
// Kelompok yang terbuka tetap terpasang saat daftar dimuat ulang diam-diam setelah modal detail ditutup.
const refreshKey = ref(0);
function refresh() {
  refreshKey.value += 1;
  load({ quiet: true });
}
// Di HP filter dilipat supaya daftar langsung terlihat; mulai 768px selalu tampil.
const filtersOpen = ref(false);
const activeFilters = computed(() => ['divisionId', 'schoolId', 'dokumen', 'search'].filter((key) => filters.value[key]).length);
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

</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro
      description="Peserta yang sudah diterima, dikelompokkan per tanggal masuk dengan angkatan terdekat di atas. Verifikasi dokumen dan data diri, tandai Data Lengkap, lalu undang ke pembekalan sebelum hari pertama."
    />

    <section
      aria-label="Master Data PKL"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <div class="flex flex-wrap items-center justify-between gap-x-4 border-b border-garis">
        <StatusTabs
          :model-value="filters.status"
          :options="statusOptions"
          :counts="list.meta?.statusCounts"
          label="Saring menurut status"
          class="min-w-0"
          @update:model-value="apply({ status: $event })"
        />
        <ViewToggle
          :model-value="filters.view"
          :options="views"
          @update:model-value="apply({ view: $event })"
        />
      </div>
      <div class="flex items-center justify-between gap-3 border-b border-garis px-4 py-3 md:hidden">
        <span class="text-sm text-teks-lembut">{{ activeFilters ? `${activeFilters} filter aktif` : 'Tanpa filter tambahan' }}</span>
        <BaseButton
          variant="secondary"
          :aria-expanded="filtersOpen ? 'true' : 'false'"
          aria-controls="filter-daftar"
          @click="filtersOpen = !filtersOpen"
        >
          {{ filtersOpen ? 'Tutup filter' : 'Filter dan cari' }}
        </BaseButton>
      </div>
      <form
        id="filter-daftar"
        class="gap-4 border-b border-garis px-4 py-4 md:grid sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.4fr)] md:px-6"
        :class="filtersOpen ? 'grid' : 'hidden'"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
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
        <BaseField
          v-slot="field"
          label="Cari nama, kode, atau NISN"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
            />
            <BaseButton
              type="submit"
              variant="secondary"
            >
              Cari
            </BaseButton>
          </div>
        </BaseField>
        <label class="flex min-h-11 items-center gap-3 text-base text-teks sm:col-span-2 lg:col-span-4">
          <input
            type="checkbox"
            class="size-4 rounded-sm accent-primer"
            :checked="filters.dokumen === 'menunggu'"
            @change="apply({ dokumen: $event.target.checked ? 'menunggu' : '' })"
          >
          Hanya peserta dengan dokumen menunggu verifikasi
        </label>
      </form>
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
