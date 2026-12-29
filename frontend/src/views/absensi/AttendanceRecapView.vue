<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import ChevronLeft from '@carbon/icons/es/chevron--left/20';
import ChevronRight from '@carbon/icons/es/chevron--right/20';
import { downloadAllowance, getRecap, validateRecap } from '../../api/attendance';
import { listDivisions } from '../../api/references';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import { formatDate, formatDateTime } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';
import { buttonClasses } from '../../components/button-classes';

// Rekap absensi dari DBIS per periode cut-off (workflow bagian 8–10): satu baris per peserta, kolom per tanggal periode
// (26 bulan sebelumnya sampai 25), lalu worktime terjadwal, lost time, dan total. HRD memvalidasi periode yang sudah
// berakhir sebagai acuan uang saku, yang dihitung untuk HRD dan admin lalu diunduh untuk Tutup Buku DBIS; Divisi hanya
// melihat peserta divisinya tanpa nominal uang saku, dan instansi hanya siswanya (tanpa validasi).
// Nama peserta membuka detail absensi (modal).
const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();
const isStaff = auth.hasRole('admin', 'hrd');
const LIMIT = 20;

const { filters, perPage, pageSizes, setPerPage, list, pageCount, offset, load, apply } = useUrlList(
  async ({ periode, divisionId, search, page, limit }) => {
    const { meta, ...recap } = await getRecap({ periode: periode || undefined, divisionId: divisionId || undefined, search: search || undefined, page, limit });
    return { items: recap.items, meta: { ...meta, recap } };
  },
  { params: { periode: 'periode', divisionId: 'divisi', search: 'cari' }, limit: LIMIT },
);
const recap = computed(() => list.value.meta?.recap);

const divisions = ref([]);
onMounted(async () => {
  if (!isStaff) return;
  try {
    divisions.value = (await listDivisions()).items.map((d) => ({ value: String(d.id), label: d.name }));
  } catch {
    divisions.value = [];
  }
});
const activeFilters = computed(() => (isStaff && filters.value.divisionId
  ? [{ key: 'divisionId', label: divisions.value.find((d) => d.value === filters.value.divisionId)?.label ?? 'Divisi terpilih' }]
  : []));

// Periode dipilih per bulan akhir cut-off; daftar pilihan 12 periode ke belakang dari periode yang tampil.
const shift = (periode, n) => {
  const date = new Date(`${periode}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + n);
  return date.toISOString().slice(0, 7);
};
const monthName = (periode) => new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${periode}-01T00:00:00Z`));
const periodOptions = computed(() => {
  if (!recap.value) return [];
  // Cukup nama bulan: "Cut-off November 2026" terpotong di HP (audit 2026-11-19); kata cut-off ada di label kontrolnya.
  return Array.from({ length: 13 }, (_, i) => shift(recap.value.periode, 1 - i)).map((p) => ({ value: p, label: monthName(p) }));
});
const goPeriode = (periode) => apply({ periode, divisionId: filters.value.divisionId, search: filters.value.search });

// Kode sel mengikuti daftar kode absensi workflow bagian 10; warna selalu disertai huruf kodenya.
const legendOpen = ref(false);
const CODES = {
  hadir: { short: 'H', label: 'Hadir', cls: 'bg-sukses-latar text-sukses' },
  terlambat: { short: 'T', label: 'Terlambat', cls: 'bg-warn-latar text-warn' },
  pulang_awal: { short: 'PA', label: 'Pulang awal', cls: 'bg-warn-latar text-warn' },
  sakit: { short: 'S', label: 'Sakit', cls: 'bg-info-latar text-info' },
  izin: { short: 'I', label: 'Izin', cls: 'bg-info-latar text-info' },
  kegiatan_sekolah: { short: 'K', label: 'Kegiatan sekolah/kampus', cls: 'bg-info-latar text-info' },
  cuti: { short: 'C', label: 'Cuti', cls: 'bg-info-latar text-info' },
  alfa: { short: 'A', label: 'Alfa', cls: 'bg-bahaya-latar text-bahaya' },
  libur: { short: '', label: 'Libur (Minggu)', cls: 'bg-permukaan-2' },
  kosong: { short: '?', label: 'Tidak ada catatan', cls: 'text-teks-samar' },
  belum: { short: '', label: 'Belum berjalan', cls: '' },
  luar: { short: '', label: 'Di luar periode PKL', cls: '' },
};
const legend = ['hadir', 'terlambat', 'pulang_awal', 'sakit', 'izin', 'kegiatan_sekolah', 'alfa', 'libur', 'kosong'];
const weekdayShort = (date) => new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
const longDate = (date) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
const rangeText = computed(() => recap.value && `${formatDate(recap.value.dari)} sampai ${formatDate(recap.value.sampai)}${recap.value.bisaDivalidasi ? '' : '. Periode berjalan; absensi terisi sampai hari ini.'}`);
const hours = (minutes) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(minutes / 60);

// Uang saku (review klien butir 16) hanya dikirim API untuk HRD dan admin. Ditampilkan setelah periode berakhir, karena
// worktime periode berjalan sudah menghitung hari yang belum terjadi. Nominal sampai sen, tanpa pembulatan lain.
const rupiah = (value) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const showAllowance = computed(() => Boolean(recap.value?.uangSaku));
const downloading = ref(false);
const downloadError = ref('');
async function download() {
  downloading.value = true;
  downloadError.value = '';
  try {
    await downloadAllowance(recap.value.periode);
    toast.success('Daftar uang saku diunduh.');
  } catch (error) {
    downloadError.value = error.message;
  } finally {
    downloading.value = false;
  }
}

const validating = ref(false);
const validateError = ref('');
async function validate() {
  validating.value = true;
  validateError.value = '';
  try {
    const result = await validateRecap(recap.value.periode);
    toast.success(`Rekap ${monthName(result.periode)} divalidasi untuk ${result.peserta} peserta.`);
    await load();
  } catch (error) {
    validateError.value = error.message;
  } finally {
    validating.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <section
      aria-label="Rekap absensi"
      class="min-w-0 rounded-lg border border-garis bg-permukaan"
    >
      <ListToolbar
        :search="filters.search"
        search-label="Cari nama atau kode peserta"
        :total="list.state === 'ready' ? list.total : null"
        noun="peserta"
        :active="activeFilters"
        :inline-keys="['divisionId']"
        @update:search="apply({ search: $event })"
        @remove="apply({ [$event]: '' })"
        @clear="apply({ divisionId: '' })"
      >
        <template #end>
          <div class="flex items-center gap-2 max-sm:w-full">
            <span
              id="label-periode"
              class="sr-only"
            >Periode cut-off</span>
            <button
              type="button"
              class="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-garis-kuat bg-permukaan text-teks hover:bg-permukaan-2 disabled:opacity-40"
              :disabled="!recap"
              aria-label="Periode sebelumnya"
              @click="goPeriode(shift(recap.periode, -1))"
            >
              <AppIcon :icon="ChevronLeft" />
            </button>
            <SelectInput
              id="pilih-periode"
              :model-value="recap?.periode ?? ''"
              :options="periodOptions"
              aria-labelledby="label-periode"
              class="min-w-0 flex-1 sm:w-64 sm:flex-none"
              @update:model-value="goPeriode"
            />
            <button
              type="button"
              class="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-garis-kuat bg-permukaan text-teks hover:bg-permukaan-2 disabled:opacity-40"
              :disabled="!recap"
              aria-label="Periode berikutnya"
              @click="goPeriode(shift(recap.periode, 1))"
            >
              <AppIcon :icon="ChevronRight" />
            </button>
          </div>
        </template>
        <template
          v-if="isStaff"
          #inline
        >
          <BaseField
            v-slot="field"
            label="Divisi"
            hide-label
          >
            <SelectInput
              :id="field.id"
              :model-value="filters.divisionId"
              :options="[{ value: '', label: 'Semua divisi' }, ...divisions]"
              @update:model-value="apply({ divisionId: $event })"
            />
          </BaseField>
        </template>
      </ListToolbar>

      <StateMessage
        v-if="list.state === 'loading' && !recap"
        kind="loading"
        message="Mengambil rekap absensi dari DBIS…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Rekap absensi tidak dapat dimuat. Data DBIS mungkin sedang tidak tersedia; coba lagi beberapa saat lagi."
      >
        <BaseButton
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>

      <div
        v-else-if="recap"
        class="flex flex-col gap-4 py-4"
      >
        <div class="flex flex-col gap-3 px-4 md:px-6">
          <!-- Rentang periode dan tombol keterangan kode sebaris; keterangan dilipat di semua ukuran supaya tabel langsung
               terlihat (sebelumnya memakan tiga baris di layar lebar). -->
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p class="text-sm tabular-nums text-teks-lembut">
              {{ rangeText }}
            </p>
            <button
              type="button"
              :class="buttonClasses('text', { compact: true })"
              :aria-expanded="legendOpen ? 'true' : 'false'"
              aria-controls="keterangan-kode"
              @click="legendOpen = !legendOpen"
            >
              {{ legendOpen ? 'Sembunyikan keterangan kode' : 'Lihat keterangan kode' }}
            </button>
          </div>
          <InlineAlert
            v-if="validateError || downloadError"
            tone="bahaya"
          >
            {{ validateError || downloadError }}
          </InlineAlert>
          <InlineAlert
            v-if="!recap.available"
            tone="info"
            title="Data absensi belum tersambung ke DBIS"
          >
            Rekap absensi tampil setelah DIIP tersambung ke DBIS.
          </InlineAlert>
          <div
            v-else-if="recap.validation"
            class="flex flex-col gap-3 rounded-md bg-sukses-latar px-4 py-3 text-sm text-sukses sm:flex-row sm:items-center sm:justify-between"
          >
            <span>Divalidasi {{ recap.validation.validator.name }}, {{ formatDateTime(recap.validation.validatedAt) }}.<template v-if="showAllowance"> Uang saku tersimpan dan siap diinput ke Tutup Buku DBIS.</template></span>
            <div
              v-if="isStaff"
              class="flex flex-col-reverse gap-2 sm:flex-row sm:shrink-0"
            >
              <BaseButton
                variant="secondary"
                :loading="validating"
                loading-text="Memvalidasi…"
                @click="validate"
              >
                Validasi ulang
              </BaseButton>
              <BaseButton
                v-if="showAllowance"
                :loading="downloading"
                loading-text="Mengunduh…"
                @click="download"
              >
                Unduh uang saku (Excel)
              </BaseButton>
            </div>
          </div>
          <div
            v-else-if="recap.bisaDivalidasi && isStaff"
            class="flex flex-col gap-3 rounded-md bg-warn-latar px-4 py-3 text-sm text-warn sm:flex-row sm:items-center sm:justify-between"
          >
            <span>Periode ini sudah berakhir dan belum divalidasi. Validasi menyimpan total worktime dan uang saku setiap peserta, lalu uang sakunya bisa diunduh untuk Tutup Buku DBIS.</span>
            <BaseButton
              :loading="validating"
              loading-text="Memvalidasi…"
              @click="validate"
            >
              Validasi rekap periode ini
            </BaseButton>
          </div>
          <ul
            v-show="legendOpen"
            id="keterangan-kode"
            class="flex flex-wrap gap-x-4 gap-y-1.5 rounded-md bg-permukaan-2 px-3 py-2 text-sm text-teks-lembut"
            aria-label="Keterangan kode"
          >
            <li
              v-for="key in legend"
              :key="key"
              class="flex items-center gap-1.5"
            >
              <span
                class="inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-garis px-1 text-xs font-semibold"
                :class="CODES[key].cls"
                aria-hidden="true"
              >{{ CODES[key].short }}</span>
              {{ CODES[key].label }}
            </li>
            <li>Total = worktime terjadwal − lost time</li>
            <li
              v-if="showAllowance"
              class="tabular-nums"
            >
              Uang saku = total ÷ {{ hours(recap.uangSaku.worktimePeriodeMenit) }} jam worktime periode × Rp{{ rupiah(recap.uangSaku.maksimal) }}<template v-if="!recap.bisaDivalidasi">
                , tampil setelah periode berakhir
              </template>
            </li>
          </ul>
        </div>

        <p
          v-if="!list.items.length"
          class="px-4 text-base text-teks-lembut md:px-6"
        >
          Tidak ada peserta dengan periode PKL di dalam periode cut-off ini.
        </p>
        <!-- min-w-0 dan relative: tanpa itu tabel (dan teks sr-only absolut di selnya) ikut melebarkan halaman ke samping. -->
        <div
          v-else
          class="relative min-w-0 overflow-x-auto border-y border-garis"
        >
          <table class="w-max min-w-full border-separate border-spacing-0 text-left text-sm">
            <caption class="sr-only">
              Rekap absensi periode {{ formatDate(recap.dari) }} sampai {{ formatDate(recap.sampai) }}
            </caption>
            <thead class="text-teks-lembut">
              <tr>
                <th
                  scope="col"
                  class="sticky left-0 z-10 w-12 border-b border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 text-right font-medium max-md:hidden"
                >
                  No
                </th>
                <th
                  scope="col"
                  class="sticky left-12 z-10 min-w-48 border-b border-r border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 font-medium max-md:left-0 max-md:min-w-0 max-md:w-36"
                >
                  Nama
                </th>
                <th
                  scope="col"
                  class="min-w-44 border-b border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 font-medium"
                >
                  Asal sekolah
                </th>
                <th
                  scope="col"
                  class="border-b border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 font-medium"
                >
                  Masuk
                </th>
                <th
                  scope="col"
                  class="border-b border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 font-medium"
                >
                  Selesai
                </th>
                <th
                  v-for="date in recap.dates"
                  :key="date"
                  scope="col"
                  class="w-9 border-b border-garis border-b-garis-kuat bg-permukaan-2 px-0.5 py-1 text-center text-xs font-medium tabular-nums"
                  :title="longDate(date)"
                >
                  <span class="block">{{ Number(date.slice(8)) }}</span>
                  <span class="block font-normal text-teks-samar">{{ weekdayShort(date) }}</span>
                </th>
                <th
                  scope="col"
                  class="border-b border-l border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 text-right font-medium"
                >
                  Worktime (jam)
                </th>
                <th
                  scope="col"
                  class="border-b border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 text-right font-medium"
                >
                  Lost time (jam)
                </th>
                <th
                  scope="col"
                  class="border-b border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 text-right font-medium"
                >
                  Total (jam)
                </th>
                <th
                  v-if="showAllowance"
                  scope="col"
                  class="border-b border-l border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 text-right font-medium"
                >
                  Uang saku (Rp)
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, i) in list.items"
                :key="row.id"
                class="cursor-pointer align-middle"
                @click="openRow($event, () => router.push({ name: 'absensi-detail', params: { id: row.id } }))"
              >
                <td class="sticky left-0 z-10 border-b border-garis bg-permukaan px-3 py-2 text-right tabular-nums text-teks-lembut max-md:hidden">
                  {{ offset + i + 1 }}
                </td>
                <th
                  scope="row"
                  class="sticky left-12 z-10 border-b border-r border-garis bg-permukaan px-3 py-2 text-left font-normal max-md:left-0 max-md:w-36 max-md:px-2.5"
                >
                  <RouterLink
                    :to="{ name: 'absensi-detail', params: { id: row.id } }"
                    class="font-medium text-tautan underline-offset-2 hover:underline"
                  >
                    {{ row.nama }}
                  </RouterLink>
                  <span class="block text-xs text-teks-lembut">{{ [row.division.name, row.workshop?.name].filter(Boolean).join(', ') }}</span>
                </th>
                <td
                  class="border-b border-garis px-3 py-2 text-teks"
                >
                  {{ row.school.name }}
                </td>
                <td class="whitespace-nowrap border-b border-garis px-3 py-2 tabular-nums text-teks">
                  {{ formatDate(row.tanggalMasuk) }}
                </td>
                <td class="whitespace-nowrap border-b border-garis px-3 py-2 tabular-nums text-teks">
                  {{ formatDate(row.tanggalSelesai) }}
                </td>
                <td
                  v-for="date in recap.dates"
                  :key="date"
                  class="border-b border-garis p-0.5 text-center"
                >
                  <span
                    v-if="row.days"
                    class="inline-flex h-7 w-8 items-center justify-center rounded-sm text-xs font-semibold"
                    :class="CODES[row.days[date]]?.cls"
                    :title="`${longDate(date)}: ${CODES[row.days[date]]?.label}`"
                  >{{ CODES[row.days[date]]?.short }}<span class="sr-only">{{ CODES[row.days[date]]?.label }}</span></span>
                </td>
                <td class="border-b border-l border-garis px-3 py-2 text-right tabular-nums text-teks">
                  {{ row.worktimeMenit === undefined ? '–' : hours(row.worktimeMenit) }}
                </td>
                <td class="border-b border-garis px-3 py-2 text-right tabular-nums text-teks">
                  {{ row.lostTimeMenit === undefined ? '–' : hours(row.lostTimeMenit) }}
                </td>
                <td class="border-b border-garis px-3 py-2 text-right font-semibold tabular-nums text-teks">
                  {{ row.totalMenit === undefined ? '–' : hours(row.totalMenit) }}
                </td>
                <td
                  v-if="showAllowance"
                  class="whitespace-nowrap border-b border-l border-garis px-3 py-2 text-right font-semibold tabular-nums text-teks"
                >
                  {{ recap.bisaDivalidasi && row.uangSaku !== undefined ? rupiah(row.uangSaku) : '–' }}
                  <!-- Pilihan di surat pernyataan hanya keterangan; nominal tetap dari worktime (keputusan pengguna). -->
                  <span
                    v-if="row.butuhUangSaku === false"
                    class="block text-xs font-normal text-teks-lembut"
                  >Memilih tidak membutuhkan</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :per-page="perPage"
          :page-sizes="pageSizes"
          :total="list.total"
          noun="peserta"
          @go="apply({ periode: filters.periode, divisionId: filters.divisionId, search: filters.search, page: $event })"
          @size="setPerPage"
        />
      </div>
    </section>
    <DetailOutlet
      list="absensi"
      @closed="load"
    />
  </div>
</template>
