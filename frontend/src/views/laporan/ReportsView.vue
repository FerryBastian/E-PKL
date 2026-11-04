<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { listDivisions } from '../../api/references';
import { downloadReport, listReport } from '../../api/reports';
import { listSchools } from '../../api/schools';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextInput from '../../components/TextInput.vue';
import { formatCutoffPeriod, formatDate, formatNumber } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { statusLabel } from '../../lib/status';
import { today } from '../../lib/today';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';

const auth = useAuthStore();
const router = useRouter();
const isStaff = auth.hasRole('admin', 'hrd');
const thisYear = Number(today().slice(0, 4));
// Periode cut-off yang sedang berjalan (26 bulan ini ke atas sudah masuk periode bulan depan).
const currentPeriod = (() => {
  const [y, m, d] = today().split('-').map(Number);
  const next = d >= 26 ? (m === 12 ? [y + 1, 1] : [y, m + 1]) : [y, m];
  return `${next[0]}-${String(next[1]).padStart(2, '0')}`;
})();

const { filters, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  (f) => listReport(f.jenis || 'berjalan', {
    year: f.tahun || thisYear, period: f.periode || currentPeriod, divisionId: f.divisionId, schoolId: f.schoolId, status: f.status, search: f.search, page: f.page, limit: f.limit,
  }),
  { params: { jenis: 'jenis', tahun: 'tahun', periode: 'periode', divisionId: 'divisi', schoolId: 'sekolah', status: 'status', search: 'cari' }, limit: 50 },
);
const kind = computed(() => filters.value.jenis || 'berjalan');
const params = computed(() => ({
  year: filters.value.tahun || thisYear, period: filters.value.periode || currentPeriod,
  divisionId: filters.value.divisionId, schoolId: filters.value.schoolId, status: filters.value.status, search: filters.value.search,
}));
const heading = computed(() => {
  if (list.value.state !== 'ready') return '';
  return kind.value === 'kunci' ? `Data PKL Kunci, periode ${formatCutoffPeriod(params.value.period, list.value.meta?.start, list.value.meta?.end)}` : `Data PKL Berjalan ${params.value.year}`;
});

const yearOptions = Array.from({ length: 5 }, (_, i) => thisYear + 1 - i).map((y) => ({ value: String(y), label: String(y) }));
const statusOptions = [{ value: '', label: 'Semua status' }, ...['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan'].map((v) => ({ value: v, label: statusLabel(v) }))];
const options = ref({ divisions: [], schools: [] });
onMounted(async () => {
  if (!isStaff) return;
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

// Jenis dan periode selalu terbuka karena menentukan laporan yang tampil; hanya penyaring lanjutan yang dilipat dan jadi chip.
const clearPanel = () => apply({ divisionId: '', schoolId: '', status: '' });
const labelIn = (items, value, fallback) => items.find((o) => o.value === value)?.label ?? fallback;
const activeFilters = computed(() => [
  filters.value.divisionId && { key: 'divisionId', label: labelIn(options.value.divisions, filters.value.divisionId, 'Divisi terpilih') },
  filters.value.schoolId && { key: 'schoolId', label: labelIn(options.value.schools, filters.value.schoolId, 'Sekolah terpilih') },
  filters.value.status && { key: 'status', label: statusLabel(filters.value.status) },
].filter(Boolean));

const downloadError = ref('');
const downloading = ref('');
async function download(format) {
  downloadError.value = '';
  downloading.value = format;
  try {
    await downloadReport(kind.value, params.value, format);
  } catch (error) {
    downloadError.value = error.message;
  } finally {
    downloading.value = '';
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <section
      :aria-label="heading || 'Data PKL'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <div class="grid gap-4 border-b border-garis px-4 py-4 sm:grid-cols-2 lg:grid-cols-4 md:px-6">
        <BaseField
          v-slot="field"
          label="Jenis data"
        >
          <SelectInput
            :id="field.id"
            :model-value="kind"
            :options="[{ value: 'berjalan', label: 'PKL Berjalan (tahunan)' }, { value: 'kunci', label: 'PKL Kunci (cut-off)' }]"
            @update:model-value="apply({ jenis: $event === 'berjalan' ? '' : $event })"
          />
        </BaseField>
        <BaseField
          v-if="kind === 'berjalan'"
          v-slot="field"
          label="Tahun"
        >
          <SelectInput
            :id="field.id"
            :model-value="String(params.year)"
            :options="yearOptions"
            @update:model-value="apply({ tahun: $event })"
          />
        </BaseField>
        <BaseField
          v-else
          v-slot="field"
          label="Periode (bulan akhir)"
          hint="Periode Februari = 26 Januari sampai 25 Februari."
        >
          <TextInput
            :id="field.id"
            :model-value="params.period"
            type="month"
            :described-by="field.describedBy"
            @update:model-value="$event && apply({ periode: $event })"
          />
        </BaseField>
      </div>
      <ListToolbar
        :search="filters.search"
        search-label="Cari nama atau kode"
        :active="activeFilters"
        @update:search="apply({ search: $event })"
        @remove="apply({ [$event]: '' })"
        @clear="clearPanel"
      >
        <template #end>
          <BaseButton
            variant="secondary"
            :loading="downloading === 'xlsx'"
            loading-text="Menyiapkan…"
            @click="download('xlsx')"
          >
            Unduh Excel
          </BaseButton>
          <BaseButton
            variant="secondary"
            :loading="downloading === 'csv'"
            loading-text="Menyiapkan…"
            @click="download('csv')"
          >
            Unduh CSV
          </BaseButton>
        </template>
        <BaseField
          v-if="isStaff"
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
          v-if="isStaff"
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
          label="Status"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.status"
            :options="statusOptions"
            @update:model-value="apply({ status: $event })"
          />
        </BaseField>
      </ListToolbar>
      <InlineAlert
        v-if="downloadError"
        tone="bahaya"
        class="mx-4 mt-4 md:mx-6"
      >
        {{ downloadError }}
      </InlineAlert>
      <h2
        v-if="heading"
        class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
      >
        {{ heading }}
        <span class="font-normal tabular-nums text-teks-lembut">({{ formatNumber(list.total) }} peserta)</span>
      </h2>
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat data peserta…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Data tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
        :message="hasFilter ? 'Tidak ada peserta yang cocok dengan filter ini.' : 'Tidak ada peserta PKL pada rentang ini.'"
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
        <ul class="divide-y divide-garis md:hidden">
          <li
            v-for="(p, i) in list.items"
            :key="p.id"
            class="relative flex flex-col gap-1 py-4 pr-4 pl-12"
          >
            <span
              class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
              aria-hidden="true"
            >{{ offset + i + 1 }}</span>
            <span class="flex items-center justify-between gap-3">
              <span class="font-medium text-teks">{{ p.nama }}</span>
              <StatusChip :value="p.status" />
            </span>
            <span class="text-sm text-teks-lembut">{{ p.school.name }}</span>
            <span class="text-sm text-teks-lembut">{{ [p.division.name, p.workshop?.name].filter(Boolean).join(', ') }}</span>
            <span class="text-sm tabular-nums text-teks">{{ formatDate(p.tanggalMasuk) }} sampai {{ formatDate(p.tanggalSelesai) }}</span>
          </li>
        </ul>
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full min-w-[60rem] text-left text-sm">
            <thead class="bg-permukaan-2 text-teks-lembut">
              <tr>
                <th
                  scope="col"
                  class="w-12 px-3 py-2 text-right font-medium"
                >
                  No
                </th>
                <th
                  scope="col"
                  class="sticky left-0 bg-permukaan-2 px-3 py-2 font-medium"
                >
                  Nama
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Asal sekolah
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Tanggal masuk
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Tanggal selesai
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Divisi
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Workshop
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Status
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(p, i) in list.items"
                :key="p.id"
                class="hover:bg-permukaan-2"
                :class="{ 'cursor-pointer': isStaff }"
                @click="isStaff && openRow($event, () => router.push({ name: 'peserta-detail', params: { id: p.id } }))"
              >
                <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                  {{ offset + i + 1 }}
                </td>
                <td class="sticky left-0 bg-permukaan px-3 py-2">
                  <RouterLink
                    v-if="isStaff"
                    :to="{ name: 'peserta-detail', params: { id: p.id } }"
                    class="font-medium text-tautan underline-offset-2 hover:underline"
                  >
                    {{ p.nama }}
                  </RouterLink>
                  <span
                    v-else
                    class="font-medium text-teks"
                  >{{ p.nama }}</span>
                  <span class="block font-mono text-xs text-teks-lembut">{{ p.kodePeserta }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ p.school.name }}
                </td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                  {{ formatDate(p.tanggalMasuk) }}
                </td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                  {{ formatDate(p.tanggalSelesai) }}
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ p.division.name }}
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ p.workshop?.name ?? '' }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="p.status" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :total="list.total"
          noun="peserta"
          @go="apply({ page: $event })"
        />
      </template>
    </section>
  </div>
</template>
