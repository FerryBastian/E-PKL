<script setup>
import { computed, onMounted, ref } from 'vue';
import Download from '@carbon/icons/es/download/16';
import { exportParticipants, listParticipantGroups, listParticipants } from '../../api/participants';
import { listDivisions, listMajors } from '../../api/references';
import { listSchools } from '../../api/schools';
import AppIcon from '../../components/AppIcon';
import DetailOutlet from '../../components/DetailOutlet.vue';
import FilterCombobox from '../../components/FilterCombobox.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import ViewToggle from '../../components/ViewToggle.vue';
import { formatDate } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { today } from '../../lib/today';
import { useAuthStore } from '../../stores/auth';
import { useUrlList } from '../../lib/use-url-list';
import ParticipantCohort from './ParticipantCohort.vue';
import ParticipantRows from './ParticipantRows.vue';

// Bawaan per angkatan (tanggal masuk): data dan dokumen harus lengkap sebelum hari pertama, jadi angkatan terdekat di
// atas. "Semua peserta" adalah daftar datar lama, urut peserta terbaru. Filter yang sama dipakai unduhan Excel.
const FILTER_PARAMS = {
  status: 'status', divisionId: 'divisi', workshopId: 'workshop', schoolId: 'sekolah', majorId: 'jurusan',
  masukDari: 'masuk-dari', masukSampai: 'masuk-sampai', asal: 'asal', dokumen: 'dokumen', search: 'cari',
};
const pick = (source) => Object.fromEntries(Object.keys(FILTER_PARAMS).map((key) => [key, source[key]]));
const { filters, list, pageCount, offset, load, apply } = useUrlList(
  ({ view, page, limit, ...rest }) => (view === 'semua'
    ? listParticipants({ ...pick(rest), page, limit, sort: '-createdAt' })
    : listParticipantGroups({ ...pick(rest), page, limit })),
  { params: { view: 'tampilan', ...FILTER_PARAMS } },
);
const grouped = computed(() => filters.value.view !== 'semua');
const views = [{ value: '', label: 'Per angkatan' }, { value: 'semua', label: 'Semua peserta' }];
const filterKeys = Object.keys(FILTER_PARAMS);
const hasFilter = computed(() => filterKeys.some((key) => filters.value[key]));
const panelKeys = filterKeys.filter((key) => !['status', 'search'].includes(key));
const clearPanel = () => apply(Object.fromEntries(panelKeys.map((key) => [key, ''])));
const clear = () => apply(Object.fromEntries(filterKeys.map((key) => [key, ''])));
// Kelompok yang terbuka tetap terpasang saat daftar dimuat ulang diam-diam setelah modal detail ditutup.
const refreshKey = ref(0);
function refresh() {
  refreshKey.value += 1;
  load({ quiet: true });
}
const statusOptions = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan'].map((v) => ({ value: v, label: statusLabel(v) }));
// Pilihan filter. Divisi membawa workshop-nya; pilihan Workshop mengikuti divisi terpilih, atau semua workshop dengan nama
// divisinya bila belum memilih divisi.
const options = ref({ divisions: [], schools: [], majors: [] });
onMounted(async () => {
  const [divisions, schools, majors] = await Promise.allSettled([listDivisions(), listSchools({ limit: 100, sort: 'name' }), listMajors()]);
  const items = (result) => (result.status === 'fulfilled' ? result.value?.items ?? [] : []);
  const byName = (a, b) => a.label.localeCompare(b.label, 'id');
  options.value = {
    divisions: items(divisions).map((dv) => ({ value: String(dv.id), label: dv.name, workshops: dv.workshops ?? [] })).sort(byName),
    schools: items(schools).map((sc) => ({ value: String(sc.id), label: sc.name, hint: sc.city ?? undefined })),
    majors: items(majors).map((m) => ({ value: String(m.id), label: m.name })).sort(byName),
  };
});
const workshopOptions = computed(() => {
  const chosen = options.value.divisions.filter((dv) => !filters.value.divisionId || dv.value === filters.value.divisionId);
  return chosen.flatMap((dv) => dv.workshops.map((w) => ({ value: String(w.id), label: w.name, hint: filters.value.divisionId ? undefined : dv.label })))
    .sort((a, b) => a.label.localeCompare(b.label, 'id'));
});
// Workshop terpilih dilepas bila divisinya diganti.
function chooseDivision(value) {
  const keep = !filters.value.workshopId || options.value.divisions.find((dv) => dv.value === value)?.workshops.some((w) => String(w.id) === filters.value.workshopId);
  apply({ divisionId: value, ...(value && !keep ? { workshopId: '' } : {}) });
}
const asalOptions = [{ value: '', label: 'Semua' }, { value: 'pengajuan', label: 'Pengajuan' }, { value: 'impor', label: 'Impor' }];
// Unduh Excel (review klien butir 1): semua status, mengikuti status, filter, dan pencarian yang sedang dipakai.
const auth = useAuthStore();
const exporting = ref(false);
const exportError = ref('');
async function exportExcel() {
  exporting.value = true;
  exportError.value = '';
  try {
    await exportParticipants(pick(filters.value), `master-data-pkl-${auth.activeCompany?.kode ?? 'semua'}-${today()}.xlsx`);
  } catch (error) {
    exportError.value = error.message || 'Excel tidak dapat diunduh. Periksa koneksi lalu coba lagi.';
  } finally {
    exporting.value = false;
  }
}
const labelIn = (items, value, fallback) => items.find((o) => o.value === value)?.label ?? fallback;
const masukLabel = computed(() => {
  const { masukDari: dari, masukSampai: sampai } = filters.value;
  if (dari && sampai) return `Masuk ${formatDate(dari)} sampai ${formatDate(sampai)}`;
  return dari ? `Masuk mulai ${formatDate(dari)}` : `Masuk sampai ${formatDate(sampai)}`;
});
const activeFilters = computed(() => [
  filters.value.divisionId && { key: 'divisionId', label: labelIn(options.value.divisions, filters.value.divisionId, 'Divisi terpilih') },
  filters.value.workshopId && { key: 'workshopId', label: labelIn(workshopOptions.value, filters.value.workshopId, 'Workshop terpilih') },
  filters.value.schoolId && { key: 'schoolId', label: labelIn(options.value.schools, filters.value.schoolId, 'Sekolah terpilih') },
  filters.value.majorId && { key: 'majorId', label: labelIn(options.value.majors, filters.value.majorId, 'Jurusan terpilih') },
  (filters.value.masukDari || filters.value.masukSampai) && { key: 'masuk', label: masukLabel.value },
  filters.value.asal && { key: 'asal', label: filters.value.asal === 'impor' ? 'Data impor sheet' : 'Data dari pengajuan' },
  filters.value.dokumen && { key: 'dokumen', label: 'Dokumen menunggu verifikasi' },
].filter(Boolean));
// Chip "masuk" mewakili dua isian rentang tanggal.
const removeFilter = (key) => apply(key === 'masuk' ? { masukDari: '', masukSampai: '' } : { [key]: '' });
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
        @remove="removeFilter"
        @clear="clearPanel"
      >
        <template #end>
          <!-- Unduh dan pilihan tampilan selalu sebaris; di HP keduanya mengisi satu baris di bawah pencarian. -->
          <div class="flex items-center gap-2 max-sm:w-full">
            <BaseButton
              variant="secondary"
              :loading="exporting"
              loading-text="Menyiapkan…"
              :title="hasFilter ? 'Mengunduh peserta yang cocok dengan filter saat ini' : 'Mengunduh semua peserta, semua status'"
              class="shrink-0 whitespace-nowrap max-sm:min-w-11 max-sm:px-3"
              @click="exportExcel"
            >
              <AppIcon :icon="Download" />
              <!-- Di HP hanya ikon supaya sebaris dengan pilihan tampilan; labelnya tetap dibacakan. -->
              <span class="max-sm:sr-only">Unduh Excel</span>
            </BaseButton>
            <ViewToggle
              class="!mx-0 !mb-0 ml-auto"
              :model-value="filters.view"
              :options="views"
              @update:model-value="apply({ view: $event })"
            />
          </div>
        </template>
        <BaseField
          v-slot="field"
          label="Divisi"
        >
          <FilterCombobox
            :id="field.id"
            :model-value="filters.divisionId"
            :options="options.divisions"
            noun="divisi"
            @update:model-value="chooseDivision"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Workshop"
        >
          <FilterCombobox
            :id="field.id"
            :model-value="filters.workshopId"
            :options="workshopOptions"
            noun="workshop"
            @update:model-value="apply({ workshopId: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Sekolah atau kampus"
        >
          <FilterCombobox
            :id="field.id"
            :model-value="filters.schoolId"
            :options="options.schools"
            noun="sekolah"
            @update:model-value="apply({ schoolId: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Jurusan"
        >
          <FilterCombobox
            :id="field.id"
            :model-value="filters.majorId"
            :options="options.majors"
            noun="jurusan"
            @update:model-value="apply({ majorId: $event })"
          />
        </BaseField>
        <fieldset class="flex flex-col gap-1.5 sm:col-span-2">
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Tanggal masuk
          </legend>
          <!-- Di HP dua tanggal bertumpuk; kolom tanggal bawaan browser terlalu lebar untuk sebaris. -->
          <div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
            <TextInput
              id="filter-masuk-dari"
              :model-value="filters.masukDari ?? ''"
              type="date"
              aria-label="Tanggal masuk dari"
              class="min-w-0"
              :max="filters.masukSampai || undefined"
              @update:model-value="apply({ masukDari: $event })"
            />
            <span
              class="text-sm text-teks-lembut"
              aria-hidden="true"
            >sampai</span>
            <TextInput
              id="filter-masuk-sampai"
              :model-value="filters.masukSampai ?? ''"
              type="date"
              aria-label="Tanggal masuk sampai"
              class="min-w-0"
              :min="filters.masukDari || undefined"
              @update:model-value="apply({ masukSampai: $event })"
            />
          </div>
        </fieldset>
        <div class="flex flex-col gap-1.5">
          <span
            id="filter-asal"
            class="text-sm font-medium text-teks-lembut"
          >Asal data</span>
          <div
            role="group"
            aria-labelledby="filter-asal"
            class="grid grid-cols-3 gap-1 rounded-md border border-garis-kuat p-0.5"
          >
            <button
              v-for="o in asalOptions"
              :key="o.value || 'semua'"
              type="button"
              class="h-10 rounded-sm px-2 text-sm font-medium transition-colors duration-150"
              :class="(filters.asal ?? '') === o.value ? 'bg-primer-lembut text-tautan' : 'text-teks-lembut hover:bg-permukaan-2 hover:text-teks'"
              :aria-pressed="(filters.asal ?? '') === o.value ? 'true' : 'false'"
              @click="apply({ asal: o.value })"
            >
              {{ o.label }}
            </button>
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          <span
            id="filter-dokumen"
            class="text-sm font-medium text-teks-lembut"
          >Dokumen</span>
          <button
            type="button"
            aria-describedby="filter-dokumen"
            class="flex h-11 items-center gap-2 rounded-md border px-3 text-left text-sm font-medium transition-colors duration-150"
            :class="filters.dokumen === 'menunggu' ? 'border-tautan bg-primer-lembut text-tautan' : 'border-garis-kuat text-teks hover:bg-permukaan-2'"
            :aria-pressed="filters.dokumen === 'menunggu' ? 'true' : 'false'"
            @click="apply({ dokumen: filters.dokumen === 'menunggu' ? '' : 'menunggu' })"
          >
            <span
              class="inline-flex size-4 shrink-0 items-center justify-center rounded-sm border"
              :class="filters.dokumen === 'menunggu' ? 'border-tautan bg-tautan text-di-primer' : 'border-garis-kuat'"
              aria-hidden="true"
            >
              <svg
                v-if="filters.dokumen === 'menunggu'"
                viewBox="0 0 16 16"
                class="size-3"
                fill="currentColor"
              ><path d="M6.5 11.2 3.3 8l-1 1 4.2 4.2 7.7-7.7-1-1z" /></svg>
            </span>
            Menunggu verifikasi
          </button>
        </div>
      </ListToolbar>
      <InlineAlert
        v-if="exportError"
        tone="bahaya"
        class="mx-4 mb-3 md:mx-6"
      >
        {{ exportError }}
      </InlineAlert>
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
