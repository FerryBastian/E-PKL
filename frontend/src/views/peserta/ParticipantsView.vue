<script setup>
import { computed, onMounted, ref } from 'vue';
import Download from '@carbon/icons/es/download/16';
import { exportParticipants, listParticipants } from '../../api/participants';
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
import { formatDate, formatMonth } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { today } from '../../lib/today';
import { useAuthStore } from '../../stores/auth';
import { useUrlList } from '../../lib/use-url-list';
import ParticipantPeriodFilter from './ParticipantPeriodFilter.vue';
import ParticipantRows from './ParticipantRows.vue';

// Tabel seperti spreadsheet klien (permintaan klien 2026-11-10, menggantikan tampilan per angkatan): semua peserta
// langsung terlihat beserta sekolah, periode, workshop, divisi, dan penanggung jawab. Urut tanggal mulai seperti sheet;
// Nama, Mulai, dan Selesai bisa diurutkan lewat kepala kolom. Filter yang sama dipakai unduhan Excel.
// Halaman Data PKL digabung ke sini (2026-11-10): PKL Berjalan dan PKL Kunci menjadi saringan Periode PKL.
const FILTER_PARAMS = {
  periode: 'periode', status: 'status', divisionId: 'divisi', area: 'area', schoolId: 'sekolah', majorId: 'jurusan',
  masukDari: 'masuk-dari', masukSampai: 'masuk-sampai', asal: 'asal', dokumen: 'dokumen', search: 'cari',
};
// Periode yang tidak berbentuk YYYY atau YYYY-MM (alamat diketik tangan) diabaikan, bukan dikirim lalu ditolak server.
const validPeriode = (value) => (/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(value ?? '') ? value : '');
const pick = (source) => ({ ...Object.fromEntries(Object.keys(FILTER_PARAMS).map((key) => [key, source[key]])), periode: validPeriode(source.periode) });
const SORTS = ['tanggalMasuk', '-tanggalMasuk', 'nama', '-nama', 'tanggalSelesai', '-tanggalSelesai'];
const { filters, perPage, pageSizes, setPerPage, list, pageCount, offset, load, apply } = useUrlList(
  ({ urut, page, limit, ...rest }) => listParticipants({ ...pick(rest), page, limit, sort: SORTS.includes(urut) ? urut : 'tanggalMasuk' }),
  // Bawaan 100 baris per halaman (permintaan klien 2026-11-10), bisa diganti 20 atau 50; 100 batas terbesar server.
  { params: { urut: 'urut', ...FILTER_PARAMS }, limit: 100 },
);
const sort = computed(() => (SORTS.includes(filters.value.urut) ? filters.value.urut : 'tanggalMasuk'));
const filterKeys = Object.keys(FILTER_PARAMS);
const hasFilter = computed(() => filterKeys.some((key) => filters.value[key]));
const panelKeys = filterKeys.filter((key) => !['status', 'search'].includes(key));
const clearPanel = () => apply(Object.fromEntries(panelKeys.map((key) => [key, ''])));
const clear = () => apply(Object.fromEntries(filterKeys.map((key) => [key, ''])));
// Setelah modal detail ditutup, daftar dimuat ulang diam-diam supaya posisi gulir tetap.
const refresh = () => load({ quiet: true });
const statusOptions = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan'].map((v) => ({ value: v, label: statusLabel(v) }));
// Pilihan filter. Satu area (mis. WORKSHOP BENER) tercatat sebagai workshop terpisah di tiap divisi, jadi pilihan Area
// workshop berisi nama unik dan disaring menurut nama di server. Area dan Divisi saling mempersempit: area terpilih
// hanya menampilkan divisi yang ada di area itu, dan sebaliknya.
const options = ref({ divisions: [], schools: [], majors: [] });
onMounted(async () => {
  const [divisions, schools, majors] = await Promise.allSettled([listDivisions(), listSchools({ limit: 100, sort: 'name' }), listMajors()]);
  const items = (result) => (result.status === 'fulfilled' ? result.value?.items ?? [] : []);
  const byName = (a, b) => a.label.localeCompare(b.label, 'id');
  options.value = {
    divisions: items(divisions).map((dv) => ({ value: String(dv.id), label: dv.name, areas: (dv.workshops ?? []).map((w) => w.name) })).sort(byName),
    schools: items(schools).map((sc) => ({ value: String(sc.id), label: sc.name, hint: sc.city ?? undefined })),
    majors: items(majors).map((m) => ({ value: String(m.id), label: m.name })).sort(byName),
  };
});
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const hasArea = (dv, area) => dv.areas.some((name) => sameName(name, area));
const areaOptions = computed(() => {
  const seen = new Map();
  const divisions = options.value.divisions.filter((dv) => !filters.value.divisionId || dv.value === filters.value.divisionId);
  for (const name of divisions.flatMap((dv) => dv.areas)) {
    const key = name.trim().toLowerCase();
    if (!seen.has(key)) seen.set(key, { value: name.trim(), label: name.trim() });
  }
  return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label, 'id'));
});
const divisionOptions = computed(() => (filters.value.area
  ? options.value.divisions.filter((dv) => hasArea(dv, filters.value.area))
  : options.value.divisions));
// Pilihan yang tidak cocok dengan pasangannya dilepas, supaya daftar tidak kosong karena kombinasi yang mustahil.
function chooseDivision(value) {
  const dv = options.value.divisions.find((d) => d.value === value);
  apply({ divisionId: value, ...(value && filters.value.area && dv && !hasArea(dv, filters.value.area) ? { area: '' } : {}) });
}
function chooseArea(value) {
  const dv = options.value.divisions.find((d) => d.value === filters.value.divisionId);
  apply({ area: value, ...(value && dv && !hasArea(dv, value) ? { divisionId: '' } : {}) });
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
    const periode = validPeriode(filters.value.periode);
    const part = periode ? `pkl-${periode.length === 4 ? 'berjalan' : 'kunci'}-${periode}-` : '';
    await exportParticipants(pick(filters.value), `master-data-pkl-${auth.activeCompany?.kode ?? 'semua'}-${part}${today()}.xlsx`);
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
// Nama periode sama dengan judul laporan dari server; rentang tanggalnya hanya dari server, dan tidak ditampilkan selama
// daftar periode baru masih dimuat supaya tidak menyebut rentang periode sebelumnya.
const periodeLabel = computed(() => {
  const periode = validPeriode(filters.value.periode);
  if (!periode) return 'Periode tidak dikenal';
  return periode.length === 4 ? `PKL Berjalan ${periode}` : `PKL Kunci periode ${formatMonth(periode)}`;
});
const periodeRange = computed(() => (list.value.state === 'ready' ? list.value.meta?.periode ?? null : null));
const activeFilters = computed(() => [
  filters.value.periode && { key: 'periode', label: periodeLabel.value },
  // Chip menyebut jenis filternya, karena nama area, divisi, dan sekolah bisa mirip satu sama lain.
  filters.value.area && { key: 'area', label: `Area: ${filters.value.area}` },
  filters.value.divisionId && { key: 'divisionId', label: `Divisi: ${labelIn(options.value.divisions, filters.value.divisionId, 'terpilih')}` },
  filters.value.schoolId && { key: 'schoolId', label: `Sekolah: ${labelIn(options.value.schools, filters.value.schoolId, 'terpilih')}` },
  filters.value.majorId && { key: 'majorId', label: `Jurusan: ${labelIn(options.value.majors, filters.value.majorId, 'terpilih')}` },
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
          <BaseButton
            variant="secondary"
            :loading="exporting"
            loading-text="Menyiapkan…"
            :title="hasFilter ? 'Mengunduh peserta yang cocok dengan filter dan periode saat ini' : 'Mengunduh semua peserta, semua status'"
            class="shrink-0 whitespace-nowrap max-sm:w-full"
            @click="exportExcel"
          >
            <AppIcon :icon="Download" />
            Unduh Excel
          </BaseButton>
        </template>
        <ParticipantPeriodFilter
          :model-value="validPeriode(filters.periode)"
          :range="periodeRange"
          @update:model-value="apply({ periode: $event })"
        />
        <!-- Urutan sama dengan kolom tabel: Area workshop lalu Divisi. -->
        <BaseField
          v-slot="field"
          label="Area workshop"
        >
          <FilterCombobox
            :id="field.id"
            :model-value="filters.area"
            :options="areaOptions"
            noun="area"
            @update:model-value="chooseArea"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Divisi"
          :hint="filters.area ? `Hanya divisi di ${filters.area}.` : ''"
        >
          <FilterCombobox
            :id="field.id"
            :model-value="filters.divisionId"
            :options="divisionOptions"
            noun="divisi"
            @update:model-value="chooseDivision"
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
        message="Memuat Master Data…"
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
      <template v-else>
        <ParticipantRows
          :items="list.items"
          :offset="offset"
          :sort="sort"
          @sort="apply({ urut: $event === 'tanggalMasuk' ? '' : $event })"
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
      list="peserta"
      @closed="refresh"
    />
  </div>
</template>
