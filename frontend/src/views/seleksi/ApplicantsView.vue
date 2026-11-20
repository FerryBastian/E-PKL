<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { listApplicantGroups, listApplicantSchoolGroups, listApplicants } from '../../api/applicants';
import { listMajors } from '../../api/references';
import { listRequests } from '../../api/requests';
import { listSchools } from '../../api/schools';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import ViewToggle from '../../components/ViewToggle.vue';
import { formatDate, formatDateTime, formatMonth } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { majorLabel, statusLabel } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';
import ApplicantGroup from './ApplicantGroup.vue';

// Pendaftaran instansi (permintaan pengguna 2026-11-17, dipisah dari mahasiswa yang mendaftar sendiri): hanya pelamar dari
// pengajuan instansi. Bawaan per instansi, supaya HRD melihat satu sekolah/kampus mengirim siapa saja. Per kuota tetap ada
// untuk memutuskan dalam batas kursi tiap kuota; "Semua pelamar" adalah daftar datar.
const loaders = { '': listApplicantSchoolGroups, kuota: listApplicantGroups, semua: listApplicants };
const { filters, perPage, pageSizes, setPerPage, list, pageCount, offset, load, apply } = useUrlList(
  ({ view, status, requestId, schoolId, majorId, periode, search, page, limit }) => (loaders[view] ?? listApplicantSchoolGroups)(
    // Daftar semua pelamar memakai urutan prioritas: yang masih diproses di atas, yang sudah diputuskan di bawah (2026-11-14).
    // Urutan kelompok ditentukan server (yang masih menunggu keputusan di atas), jadi `sort` di sana diabaikan.
    { source: 'sekolah', status, requestId, schoolId, majorId, periode, search, page, limit, sort: view === 'semua' ? 'prioritas' : 'submittedAt' },
  ),
  { params: { view: 'tampilan', status: 'status', requestId: 'kuota', schoolId: 'sekolah', majorId: 'jurusan', periode: 'periode', search: 'cari' } },
);
const grouped = computed(() => filters.value.view !== 'semua');
const groupKind = computed(() => (filters.value.view === 'kuota' ? 'kuota' : 'instansi'));
const views = [{ value: '', label: 'Per instansi', short: 'Instansi' }, { value: 'kuota', label: 'Per program PKL', short: 'Program' }, { value: 'semua', label: 'Semua calon peserta PKL', short: 'Semua' }];
const filterKeys = ['status', 'requestId', 'schoolId', 'majorId', 'periode', 'search'];
const hasFilter = computed(() => filterKeys.some((key) => filters.value[key]));
const router = useRouter();
const panelKeys = ['requestId', 'schoolId', 'majorId', 'periode'];
const clearPanel = () => apply(Object.fromEntries(panelKeys.map((key) => [key, ''])));
const clear = () => apply(Object.fromEntries(filterKeys.map((key) => [key, ''])));
const labelIn = (items, value, fallback) => items.find((o) => o.value === value)?.label ?? fallback;

const statusOptions = ['pengajuan_masuk', 'interview', 'diterima', 'ditolak'].map((v) => ({ value: v, label: statusLabel(v) }));
const options = ref({ quotas: [], schools: [], majors: [] });
// Mahasiswa yang mendaftar sendiri tidak tampil di sini; jumlah yang menunggu keputusan disebut dengan tautan ke menunya.
const mandiriWaiting = ref(0);
onMounted(async () => {
  listApplicants({ source: 'siswa', limit: 1 })
    .then(({ meta }) => { mandiriWaiting.value = (meta.statusCounts?.pengajuan_masuk ?? 0) + (meta.statusCounts?.interview ?? 0); })
    .catch(() => {});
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
  filters.value.schoolId && { key: 'schoolId', label: labelIn(options.value.schools, filters.value.schoolId, 'Instansi terpilih') },
  filters.value.majorId && { key: 'majorId', label: labelIn(options.value.majors, filters.value.majorId, 'Jurusan terpilih') },
  filters.value.periode && { key: 'periode', label: `Mulai ${formatMonth(filters.value.periode)}` },
].filter(Boolean));

// Kelompok yang terbuka tetap terpasang saat daftar dimuat ulang diam-diam (setelah modal detail atau aksi massal ditutup).
const refreshKey = ref(0);
function refresh() {
  refreshKey.value += 1;
  load({ quiet: true });
}

const nextInterview = (a) => (a.status === 'interview' && a.interviews[0]?.status === 'dijadwalkan' ? a.interviews[0].scheduledAt : null);
const place = (a) => [a.application.request.division.name, a.application.request.workshop?.name].filter(Boolean).join(', ');
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <InlineAlert
      v-if="mandiriWaiting"
      tone="info"
    >
      {{ mandiriWaiting }} mahasiswa yang mendaftar sendiri menunggu keputusan.
      <RouterLink
        :to="{ name: 'seleksi-mandiri', query: { status: 'pengajuan_masuk' } }"
        class="ml-1 font-medium underline underline-offset-2"
      >
        Buka Pendaftaran mandiri
      </RouterLink>
    </InlineAlert>
    <section
      aria-label="Pendaftaran instansi"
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
        search-label="Cari nama, nomor, atau NISN"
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
        <template #end>
          <ViewToggle
            :model-value="filters.view"
            :options="views"
            @update:model-value="apply({ view: $event })"
          />
        </template>

        <BaseField
          v-slot="field"
          label="Instansi"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.schoolId"
            :options="[{ value: '', label: 'Semua instansi' }, ...options.schools]"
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
        :message="grouped ? `Memuat ${groupKind === 'kuota' ? 'program PKL' : 'instansi'} dan calon peserta PKL…` : 'Memuat daftar calon peserta PKL…'"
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
        :message="hasFilter ? `Tidak ada calon peserta PKL${filters.status ? ` dengan status ${statusLabel(filters.status)}` : ''} yang cocok dengan filter ini.` : 'Belum ada calon peserta PKL dari instansi. Pengajuan dari sekolah dan kampus muncul di sini.'"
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
            :key="groupKind === 'kuota' ? `kuota-${g.request.id}` : `instansi-${g.school.id}`"
          >
            <ApplicantGroup
              :group="g"
              :kind="groupKind"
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
          :noun="groupKind === 'kuota' ? 'program PKL' : 'instansi'"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
      </template>
      <template v-else>
        <ul class="divide-y divide-garis md:hidden">
          <li
            v-for="(a, i) in list.items"
            :key="a.id"
          >
            <RouterLink
              :to="{ name: 'seleksi-detail', params: { id: a.id } }"
              class="relative flex flex-col gap-1 py-4 pr-4 pl-12 hover:bg-permukaan-2"
            >
              <span
                class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span class="flex items-center justify-between gap-3">
                <StatusChip :value="a.status" />
                <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(a.application.submittedAt) }}</span>
              </span>
              <span class="font-medium text-tautan">{{ a.nama }}</span>
              <span class="text-sm text-teks-lembut">{{ a.application.school.name }}, {{ majorLabel(a) }}</span>
              <span class="text-sm text-teks-lembut">{{ place(a) }}</span>
              <span
                v-if="nextInterview(a)"
                class="text-sm tabular-nums text-teks"
              >Interview {{ formatDateTime(nextInterview(a)) }}</span>
            </RouterLink>
          </li>
        </ul>
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full min-w-[56rem] text-left text-sm">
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
                  class="px-3 py-2 font-medium"
                >
                  Status
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Diajukan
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
                  Sekolah dan jurusan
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
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(a, i) in list.items"
                :key="a.id"
                class="cursor-pointer align-top hover:bg-permukaan-2"
                @click="openRow($event, () => router.push({ name: 'seleksi-detail', params: { id: a.id } }))"
              >
                <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                  {{ offset + i + 1 }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="a.status" />
                </td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                  {{ formatDate(a.application.submittedAt) }}
                </td>
                <td class="sticky left-0 bg-permukaan px-3 py-2">
                  <RouterLink
                    :to="{ name: 'seleksi-detail', params: { id: a.id } }"
                    class="font-medium text-tautan underline-offset-2 hover:underline"
                  >
                    {{ a.nama }}
                  </RouterLink>
                  <span class="block font-mono text-xs text-teks-lembut whitespace-nowrap">{{ a.noRegistrasiPeserta }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ a.application.school.name }}
                  <span class="block text-teks-lembut">{{ majorLabel(a) }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ place(a) }}
                </td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                  {{ nextInterview(a) ? formatDateTime(nextInterview(a)) : '' }}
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
          noun="calon peserta PKL"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
      </template>
    </section>
    <DetailOutlet
      list="seleksi"
      @closed="refresh"
    />
  </div>
</template>
