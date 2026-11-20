<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { listApplicants } from '../../api/applicants';
import { listMajors } from '../../api/references';
import { listRequests } from '../../api/requests';
import { listSchools } from '../../api/schools';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import SelectInput from '../../components/SelectInput.vue';
import SelectionBar from '../../components/SelectionBar.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate, formatDateTime, formatMonth } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { gradeLabels, levelLabels, majorLabel, statusLabel } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';
import { useFilePreviewStore } from '../../stores/file-preview';
import { useToastStore } from '../../stores/toast';
import ApplicantBulkDialog from './ApplicantBulkDialog.vue';

// Pendaftaran mandiri (permintaan pengguna 2026-11-17, dipisah dari Pendaftaran instansi): mahasiswa dan siswa SMK/SMA
// yang mendaftar sendiri, satu baris per orang. Urutan prioritas: yang masih diproses di atas, yang sudah diputuskan di
// bawah. CV dan KTM mahasiswa bisa dibuka langsung dari baris; siswa tidak mengunggah berkas, jadi barisnya memuat
// telepon sekolah. Berkas lain dan isian lamaran ada di detail.
const { filters, perPage, pageSizes, setPerPage, list, pageCount, offset, load, apply } = useUrlList(
  ({ status, requestId, schoolId, majorId, periode, search, page, limit }) => listApplicants(
    { source: 'siswa', status, requestId, schoolId, majorId, periode, search, page, limit, sort: 'prioritas' },
  ),
  { params: { status: 'status', requestId: 'kuota', schoolId: 'kampus', majorId: 'jurusan', periode: 'periode', search: 'cari' } },
);
const filterKeys = ['status', 'requestId', 'schoolId', 'majorId', 'periode', 'search'];
const hasFilter = computed(() => filterKeys.some((key) => filters.value[key]));
const router = useRouter();
const panelKeys = ['schoolId', 'majorId', 'periode'];
const clearPanel = () => apply(Object.fromEntries(panelKeys.map((key) => [key, ''])));
const clear = () => apply(Object.fromEntries(filterKeys.map((key) => [key, ''])));
const labelIn = (items, value, fallback) => items.find((o) => o.value === value)?.label ?? fallback;

const statusOptions = ['pengajuan_masuk', 'interview', 'diterima', 'ditolak'].map((v) => ({ value: v, label: statusLabel(v) }));
const options = ref({ quotas: [], schools: [], majors: [] });
onMounted(async () => {
  try {
    const [quotas, schools, majors] = await Promise.all([
      listRequests({ limit: 100, sort: '-updatedAt' }),
      listSchools({ limit: 100, sort: 'name' }),
      listMajors(),
    ]);
    options.value = {
      quotas: quotas.items.filter((q) => ['dibuka', 'terpenuhi'].includes(q.status))
        .map((q) => ({ value: String(q.id), label: `${q.nomor}, ${q.division.name}${q.workshop ? ` ${q.workshop.name}` : ''}` })),
      schools: schools.items.map((s) => ({ value: String(s.id), label: s.name })),
      majors: majors.items.map((m) => ({ value: String(m.id), label: m.name })),
    };
  } catch {
    // Filter tanpa pilihan tetap bisa dipakai lewat pencarian.
  }
});

const activeFilters = computed(() => [
  filters.value.requestId && { key: 'requestId', label: labelIn(options.value.quotas, filters.value.requestId, 'Program PKL terpilih') },
  filters.value.schoolId && { key: 'schoolId', label: labelIn(options.value.schools, filters.value.schoolId, 'Sekolah atau kampus terpilih') },
  filters.value.majorId && { key: 'majorId', label: labelIn(options.value.majors, filters.value.majorId, 'Jurusan terpilih') },
  filters.value.periode && { key: 'periode', label: `Mulai ${formatMonth(filters.value.periode)}` },
].filter(Boolean));

const nextInterview = (a) => (a.status === 'interview' && a.interviews[0]?.status === 'dijadwalkan' ? a.interviews[0].scheduledAt : null);
const place = (a) => [a.application.request.division.name, a.application.request.workshop?.name].filter(Boolean).join(', ');
const isSiswa = (a) => a.studentDetail?.kategori === 'siswa';
const level = (a) => {
  if (!a.studentDetail) return '';
  return isSiswa(a) ? `kelas ${gradeLabels[a.studentDetail.kelas] ?? ''}` : `${levelLabels[a.studentDetail.jenjang] ?? ''}, semester ${a.studentDetail.semester}`;
};
const detailTo = (a) => ({ name: 'seleksi-mandiri-detail', params: { id: a.id } });
const files = useFilePreviewStore();

// Aksi massal seperti di Pendaftaran instansi: hanya pelamar yang belum diputuskan yang bisa dipilih.
const toast = useToastStore();
const selectable = (a) => ['pengajuan_masuk', 'interview'].includes(a.status);
const selected = ref([]);
const selectableRows = computed(() => list.value.items.filter(selectable));
const chosen = computed(() => list.value.items.filter((a) => selected.value.includes(a.id)));
const chosenNew = computed(() => chosen.value.filter((a) => a.status === 'pengajuan_masuk'));
const allChecked = computed(() => selectableRows.value.length > 0 && selected.value.length === selectableRows.value.length);
const someChecked = computed(() => selected.value.length > 0 && !allChecked.value);
const toggleAll = (checked) => { selected.value = checked ? selectableRows.value.map((a) => a.id) : []; };
const bulk = ref({ open: false, mode: 'schedule' });
const failures = ref([]);
function openBulk(mode) {
  failures.value = [];
  bulk.value = { open: true, mode };
}
const bulkApplicants = computed(() => (bulk.value.mode === 'schedule' ? chosenNew.value : chosen.value));
function done({ data, message }) {
  if (data.berhasil.length) toast.success(message);
  failures.value = data.gagal;
  selected.value = [];
  load({ quiet: true });
}
function refresh() {
  selected.value = [];
  load({ quiet: true });
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <section
      aria-label="Pendaftaran mandiri"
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
      </div>
      <ListToolbar
        :search="filters.search"
        search-label="Cari nama, nomor, NISN, atau NIM"
        :active="activeFilters"
        :inline-keys="['requestId']"
        @update:search="apply({ search: $event })"
        @remove="apply({ [$event]: '' })"
        @clear="clearPanel"
      >
        <template #inline>
          <BaseField
            v-slot="field"
            label="Program PKL"
            hide-label
          >
            <SelectInput
              :id="field.id"
              :model-value="filters.requestId"
              :options="[{ value: '', label: 'Semua program PKL' }, ...options.quotas]"
              @update:model-value="apply({ requestId: $event })"
            />
          </BaseField>
        </template>

        <BaseField
          v-slot="field"
          label="Sekolah atau kampus"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.schoolId"
            :options="[{ value: '', label: 'Semua sekolah dan kampus' }, ...options.schools]"
            @update:model-value="apply({ schoolId: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Jurusan"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.majorId"
            :options="[{ value: '', label: 'Semua jurusan' }, ...options.majors]"
            @update:model-value="apply({ majorId: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Bulan mulai PKL"
        >
          <TextInput
            :id="field.id"
            :model-value="filters.periode"
            type="month"
            @update:model-value="apply({ periode: $event })"
          />
        </BaseField>
      </ListToolbar>
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat pendaftar mandiri…"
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
        :message="hasFilter ? `Tidak ada pendaftar mandiri${filters.status ? ` dengan status ${statusLabel(filters.status)}` : ''} yang cocok dengan filter ini.` : 'Belum ada siswa atau mahasiswa yang mendaftar sendiri. Pendaftaran dari akun siswa dan mahasiswa muncul di sini.'"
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
        <InlineAlert
          v-if="failures.length"
          tone="warn"
          :title="`${failures.length} calon peserta PKL tidak diproses`"
          class="mx-4 mt-4 md:mx-6"
        >
          <ul class="mt-1 flex flex-col gap-1">
            <li
              v-for="f in failures"
              :key="f.id"
            >
              {{ f.nama ?? `Calon peserta PKL #${f.id}` }}: {{ f.message }}
            </li>
          </ul>
        </InlineAlert>

        <!-- HP: satu kartu per orang, kotak pilih di kiri. -->
        <ul class="divide-y divide-garis md:hidden">
          <li
            v-for="(a, i) in list.items"
            :key="a.id"
            class="flex"
          >
            <label
              v-if="selectable(a)"
              class="flex w-12 shrink-0 cursor-pointer justify-center pt-4"
            >
              <input
                v-model="selected"
                type="checkbox"
                :value="a.id"
                class="size-5 rounded-sm accent-tautan"
                :aria-label="`Pilih ${a.nama}`"
              >
            </label>
            <span
              v-else
              class="w-12 shrink-0"
            />
            <div class="flex min-w-0 flex-1 flex-col gap-1 py-4 pr-4">
              <span class="flex items-center justify-between gap-3">
                <StatusChip :value="a.status" />
                <span class="text-sm tabular-nums text-teks-lembut">{{ offset + i + 1 }} · {{ formatDate(a.application.submittedAt) }}</span>
              </span>
              <RouterLink
                :to="detailTo(a)"
                class="font-medium text-tautan underline-offset-2 hover:underline"
              >
                {{ a.nama }}
              </RouterLink>
              <span class="text-sm text-teks-lembut">{{ a.application.school.name }}, {{ majorLabel(a) }}</span>
              <span
                v-if="level(a)"
                class="text-sm text-teks-lembut"
              >{{ level(a) }}</span>
              <span class="text-sm text-teks-lembut">{{ place(a) }}</span>
              <span
                v-if="nextInterview(a)"
                class="text-sm tabular-nums text-teks"
              >Interview {{ formatDateTime(nextInterview(a)) }}</span>
              <span
                v-if="isSiswa(a)"
                class="text-sm tabular-nums text-teks"
              >Telp. sekolah {{ a.studentDetail.teleponInstansi }}</span>
              <span
                v-else-if="a.studentDetail"
                class="mt-1 flex gap-2"
              >
                <BaseButton
                  variant="text"
                  compact
                  @click="files.openFile(a.studentDetail.cv)"
                >
                  CV
                </BaseButton>
                <BaseButton
                  variant="text"
                  compact
                  @click="files.openFile(a.studentDetail.ktm)"
                >
                  KTM
                </BaseButton>
              </span>
            </div>
          </li>
        </ul>
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full min-w-[60rem] text-left text-sm">
            <thead class="bg-permukaan-2 text-teks-lembut">
              <tr>
                <th
                  scope="col"
                  class="w-12 px-3 py-2"
                >
                  <input
                    v-if="selectableRows.length"
                    type="checkbox"
                    class="size-4 rounded-sm accent-tautan"
                    :checked="allChecked"
                    :indeterminate="someChecked"
                    aria-label="Pilih semua pendaftar yang belum diputuskan di halaman ini"
                    @change="toggleAll($event.target.checked)"
                  >
                  <span
                    v-else
                    class="sr-only"
                  >Pilih</span>
                </th>
                <th
                  scope="col"
                  class="w-12 px-3 py-2 text-right font-medium"
                >
                  No
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Status
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Mendaftar
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Nama
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Sekolah atau kampus
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Penempatan
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Interview
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Berkas atau kontak
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(a, i) in list.items"
                :key="a.id"
                class="cursor-pointer align-top"
                :class="selected.includes(a.id) ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
                @click="openRow($event, () => router.push(detailTo(a)))"
              >
                <td class="px-3 py-2">
                  <input
                    v-if="selectable(a)"
                    v-model="selected"
                    type="checkbox"
                    :value="a.id"
                    class="size-4 rounded-sm accent-tautan"
                    :aria-label="`Pilih ${a.nama}`"
                  >
                </td>
                <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                  {{ offset + i + 1 }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="a.status" />
                </td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                  {{ formatDate(a.application.submittedAt) }}
                </td>
                <td class="px-3 py-2">
                  <RouterLink
                    :to="detailTo(a)"
                    class="font-medium text-tautan underline-offset-2 hover:underline"
                  >
                    {{ a.nama }}
                  </RouterLink>
                  <span class="block font-mono text-xs text-teks-lembut whitespace-nowrap">{{ a.noRegistrasiPeserta }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ a.application.school.name }}
                  <span class="block text-teks-lembut">{{ [majorLabel(a), level(a)].filter(Boolean).join(', ') }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ place(a) }}
                  <span class="block font-mono text-xs text-teks-lembut">{{ a.application.request.nomor }}</span>
                </td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                  {{ nextInterview(a) ? formatDateTime(nextInterview(a)) : '' }}
                </td>
                <td class="whitespace-nowrap px-3 py-1">
                  <span
                    v-if="isSiswa(a)"
                    class="block py-1 tabular-nums text-teks"
                  >Telp. sekolah {{ a.studentDetail.teleponInstansi }}</span>
                  <template v-else-if="a.studentDetail">
                    <BaseButton
                      variant="text"
                      compact
                      :aria-label="`CV ${a.nama}`"
                      @click="files.openFile(a.studentDetail.cv)"
                    >
                      CV
                    </BaseButton>
                    <BaseButton
                      variant="text"
                      compact
                      class="ml-1"
                      :aria-label="`KTM ${a.nama}`"
                      @click="files.openFile(a.studentDetail.ktm)"
                    >
                      KTM
                    </BaseButton>
                  </template>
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
          noun="pendaftar"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
        <SelectionBar
          :count="selected.length"
          noun="pendaftar"
          @clear="selected = []"
        >
          <BaseButton
            compact
            :disabled="!chosenNew.length"
            @click="openBulk('schedule')"
          >
            {{ chosenNew.length ? `Jadwalkan interview ${chosenNew.length}` : 'Jadwalkan interview' }}
          </BaseButton>
          <BaseButton
            compact
            variant="danger"
            @click="openBulk('reject')"
          >
            Tolak {{ selected.length }}
          </BaseButton>
        </SelectionBar>
      </template>
    </section>
    <ApplicantBulkDialog
      v-model:open="bulk.open"
      :mode="bulk.mode"
      :applicants="bulkApplicants"
      :skipped="bulk.mode === 'schedule' ? chosen.length - chosenNew.length : 0"
      @done="done"
    />
    <DetailOutlet
      list="seleksi-mandiri"
      @closed="refresh"
    />
  </div>
</template>
