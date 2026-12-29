<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import Download from '@carbon/icons/es/download/16';
import { exportParticipants, listDataDiri, listParticipants } from '../../api/participants';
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
import DataDiriRows from './DataDiriRows.vue';
import { DEFAULT_KATEGORI, KATEGORI, kategoriOf } from './data-diri-kategori';
import PageIntro from '../../components/PageIntro.vue';
import ParticipantRows from './ParticipantRows.vue';
import { segmentedGroup, segmentedItem } from '../../components/button-classes';
import { useToastStore } from '../../stores/toast';

// Dua menu dari halaman ini (permintaan klien 2026-11-10, mengikuti sheet klien): `berjalan` = PKL Berjalan dan
// `data-diri` = Data Diri PKL. Keduanya memakai saringan, pencarian, dan urutan yang sama, tetapi isinya berbeda (koreksi
// klien 2026-11-11): PKL Berjalan hanya peserta Aktif dan Siap Mulai (`lingkup=berjalan`, seperti tab PKL Berjalan di
// sheet) dengan kolom dan Excel tab itu; Data Diri PKL semua status dengan tombol bagian dan Excel per bagian. Urut tanggal
// mulai seperti sheet; Nama, Mulai, dan Selesai bisa diurutkan lewat kepala kolom.
const props = defineProps({ mode: { type: String, default: 'berjalan' } });
const dataDiri = props.mode === 'data-diri';
const listRoute = dataDiri ? 'peserta-data-diri' : 'peserta';
const FILTER_PARAMS = {
  periode: 'periode', status: 'status', divisionId: 'divisi', area: 'area', schoolId: 'sekolah', majorId: 'jurusan',
  masukDari: 'masuk-dari', masukSampai: 'masuk-sampai', asal: 'asal', dokumen: 'dokumen', search: 'cari',
};
// Periode yang tidak berbentuk YYYY atau YYYY-MM (alamat diketik tangan) diabaikan, bukan dikirim lalu ditolak server.
const validPeriode = (value) => (/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(value ?? '') ? value : '');
const lingkup = dataDiri ? {} : { lingkup: 'berjalan' };
const pick = (source) => ({ ...Object.fromEntries(Object.keys(FILTER_PARAMS).map((key) => [key, source[key]])), periode: validPeriode(source.periode) });
const SORTS = ['tanggalMasuk', '-tanggalMasuk', 'nama', '-nama', 'tanggalSelesai', '-tanggalSelesai'];
const { filters, perPage, pageSizes, setPerPage, list, pageCount, offset, load, apply } = useUrlList(
  ({ urut, page, limit, ...rest }) => (dataDiri ? listDataDiri : listParticipants)({ ...pick(rest), ...lingkup, page, limit, sort: SORTS.includes(urut) ? urut : 'tanggalMasuk' }),
  // Bawaan 100 baris per halaman (permintaan klien 2026-11-10), bisa diganti 20 atau 50; 100 batas terbesar server.
  // `kategori` (tab Data Diri) disimpan di alamat seperti urutan, bukan saringan: tidak ikut terhapus oleh Hapus semua.
  { params: { urut: 'urut', ...(dataDiri ? { kategori: 'kategori' } : {}), ...FILTER_PARAMS }, limit: 100 },
);
const route = useRoute();
const kategori = computed(() => kategoriOf(filters.value.kategori).key);
// Tab sub-halaman Data Diri berupa tautan: saringan ikut, halaman kembali ke 1.
// Selalu menuju halaman daftar (audit 2026-11-19): tautan relatif ikut menunjuk ke detail yang sedang terbuka di modal,
// sehingga Sebelumnya/Berikutnya di modal menghitungnya sebagai baris pertama ("1 dari 15"). `bagian` milik modal detail.
const kategoriLink = (key) => {
  return { name: listRoute, query: { ...route.query, bagian: undefined, kategori: key === DEFAULT_KATEGORI ? undefined : key, halaman: undefined } };
};
const sort = computed(() => (SORTS.includes(filters.value.urut) ? filters.value.urut : 'tanggalMasuk'));
const filterKeys = Object.keys(FILTER_PARAMS);
const hasFilter = computed(() => filterKeys.some((key) => filters.value[key]));
const panelKeys = filterKeys.filter((key) => !['status', 'search'].includes(key));
const clearPanel = () => apply(Object.fromEntries(panelKeys.map((key) => [key, ''])));
const clear = () => apply(Object.fromEntries(filterKeys.map((key) => [key, ''])));
// Setelah modal detail ditutup, daftar dimuat ulang diam-diam supaya posisi gulir tetap.
const refresh = () => load({ quiet: true });
const statusOptions = (dataDiri ? ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan'] : ['aktif', 'siap_mulai'])
  .map((v) => ({ value: v, label: statusLabel(v) }));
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
// Unduh Excel (review klien butir 1) mengikuti status, filter, dan pencarian yang sedang dipakai; PKL Berjalan memakai
// kolom tab PKL Berjalan sheet klien, Data Diri PKL kolom bagian yang dibuka.
const auth = useAuthStore();
const toast = useToastStore();
// `exporting` berisi tombol yang sedang mengunduh: 'tab' (bagian yang dibuka) atau 'semua' (2026-11-13, semua kolom data
// diri dalam satu sheet).
const exporting = ref('');
const exportError = ref('');
async function exportExcel(which = 'tab') {
  exporting.value = which;
  exportError.value = '';
  try {
    const periode = validPeriode(filters.value.periode);
    const part = periode ? `pkl-${periode.length === 4 ? 'berjalan' : 'kunci'}-${periode}-` : '';
    const company = auth.activeCompany?.kode ?? 'semua';
    // Data Diri mengunduh tab yang sedang dibuka (kolom dasar dan kolom kategorinya), atau semua kolom sekaligus.
    const target = which === 'semua' ? 'semua' : kategori.value;
    if (dataDiri) await exportParticipants({ ...pick(filters.value), kategori: target }, `data-diri-pkl-${target}-${company}-${part}${today()}.xlsx`);
    else await exportParticipants({ ...pick(filters.value), ...lingkup }, `pkl-berjalan-${company}-${part}${today()}.xlsx`);
    toast.success('Excel diunduh.');
  } catch (error) {
    exportError.value = error.message || 'Excel tidak dapat diunduh. Periksa koneksi lalu coba lagi.';
  } finally {
    exporting.value = '';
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
  filters.value.dokumen && { key: 'dokumen', label: { belum_unggah: 'Belum mengunggah dokumen wajib', ditolak: 'Dokumen ditolak, menunggu unggah ulang' }[filters.value.dokumen] ?? 'Dokumen menunggu verifikasi' },
].filter(Boolean));
// Chip "masuk" mewakili dua isian rentang tanggal.
const removeFilter = (key) => apply(key === 'masuk' ? { masukDari: '', masukSampai: '' } : { [key]: '' });
</script>

<template>
  <div class="flex flex-col gap-4">
    <!-- Aksi halaman: dipindah PageIntro ke ujung kanan toolbar daftar. -->
    <PageIntro>
      <!-- Data Diri PKL: tombol bagian yang dibuka menyebut bagiannya, ditambah Unduh semua data (2026-11-13). Di HP keduanya
           turun ke baris sendiri dan berbagi lebar; bila tidak muat berdampingan, bertumpuk (audit 2026-11-19). -->
      <div class="flex flex-wrap gap-2 max-md:w-full max-md:[&>*]:flex-1">
        <BaseButton
          variant="secondary"
          :loading="exporting === 'tab'"
          :disabled="Boolean(exporting)"
          loading-text="Menyiapkan…"
          :title="dataDiri ? `Mengunduh kolom ${kategoriOf(kategori).label} untuk peserta yang cocok dengan saringan saat ini` : hasFilter ? 'Mengunduh kolom PKL Berjalan untuk peserta yang cocok dengan filter dan periode saat ini' : 'Mengunduh kolom PKL Berjalan untuk semua peserta Aktif dan Siap Mulai'"
          class="whitespace-nowrap"
          @click="exportExcel('tab')"
        >
          <AppIcon :icon="Download" />
          {{ dataDiri ? `Unduh ${kategoriOf(kategori).label}` : 'Unduh Excel' }}
        </BaseButton>
        <BaseButton
          v-if="dataDiri"
          variant="text"
          :loading="exporting === 'semua'"
          :disabled="Boolean(exporting)"
          loading-text="Menyiapkan…"
          title="Mengunduh semua kolom data diri dalam satu sheet untuk peserta yang cocok dengan saringan saat ini"
          class="whitespace-nowrap"
          @click="exportExcel('semua')"
        >
          <AppIcon :icon="Download" />
          Unduh semua data
        </BaseButton>
      </div>
    </PageIntro>
    <!-- Bagian Data Diri PKL (hanya di Data Diri PKL): baris sendiri di bawah judul (judul tidak berbagi baris), tombol berikon yang berbeda dari tab
         status bergaris bawah di dalam kartu (pindah bagian vs saring). Isi tiap bagian ada di tooltip dan untuk pembaca layar. -->
    <nav
      v-if="dataDiri"
      aria-label="Bagian data diri"
      :class="[segmentedGroup, 'w-fit']"
    >
      <RouterLink
        v-for="k in KATEGORI"
        :key="k.key"
        :to="kategoriLink(k.key)"
        :aria-current="k.key === kategori ? 'page' : undefined"
        :title="k.hint"
        :class="segmentedItem(k.key === kategori)"
      >
        <AppIcon :icon="k.icon" />
        {{ k.label }}
        <span class="sr-only">: {{ k.hint }}</span>
      </RouterLink>
    </nav>
    <section
      :aria-label="dataDiri ? 'Data Diri PKL' : 'PKL Berjalan'"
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
        :inline-keys="['area', 'divisionId']"
        :total="list.state === 'ready' ? list.total : null"
        noun="peserta"
        @update:search="apply({ search: $event })"
        @remove="removeFilter"
        @clear="clearPanel"
      >
        <!-- Filter utama di baris pencarian (urutan sama dengan kolom tabel); sisanya di Filter lainnya. -->
        <template #inline>
          <BaseField
            v-slot="field"
            label="Area workshop"
            hide-label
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
            hide-label
          >
            <FilterCombobox
              :id="field.id"
              :model-value="filters.divisionId"
              :options="divisionOptions"
              noun="divisi"
              @update:model-value="chooseDivision"
            />
          </BaseField>
        </template>
        <ParticipantPeriodFilter
          :model-value="validPeriode(filters.periode)"
          :range="periodeRange"
          @update:model-value="apply({ periode: $event })"
        />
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
        <!-- 1024–1279px: Asal data dan Dokumen selebar dua kolom supaya pilihan Asal data tidak terpotong. -->
        <div class="flex flex-col gap-1.5 lg:col-span-2 xl:col-span-1">
          <span
            id="filter-asal"
            class="text-sm font-medium text-teks-lembut"
          >Asal data</span>
          <div
            role="group"
            aria-labelledby="filter-asal"
            :class="segmentedGroup"
          >
            <button
              v-for="o in asalOptions"
              :key="o.value || 'semua'"
              type="button"
              :class="[segmentedItem((filters.asal ?? '') === o.value, { dense: true }), 'min-w-0 flex-1']"
              :aria-pressed="(filters.asal ?? '') === o.value ? 'true' : 'false'"
              @click="apply({ asal: o.value })"
            >
              {{ o.label }}
            </button>
          </div>
        </div>
        <div class="flex flex-col gap-1.5 lg:col-span-2 xl:col-span-1">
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
        :message="dataDiri ? 'Memuat data diri peserta…' : 'Memuat peserta…'"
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
        :message="hasFilter ? 'Tidak ada peserta yang cocok dengan filter ini.' : dataDiri ? 'Belum ada peserta. Peserta tercatat di sini saat calon peserta PKL diterima di Pendaftaran instansi atau Pendaftaran mandiri.' : 'Belum ada peserta yang sedang PKL atau siap mulai. Peserta tampil di sini setelah berstatus Siap Mulai.'"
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
        <component
          :is="dataDiri ? DataDiriRows : ParticipantRows"
          v-bind="dataDiri ? { kategori } : {}"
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
      :list="listRoute"
      @closed="refresh"
    />
  </div>
</template>
