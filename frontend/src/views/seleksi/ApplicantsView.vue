<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { listApplicantGroups, listApplicants } from '../../api/applicants';
import { listMajors } from '../../api/references';
import { listRequests } from '../../api/requests';
import { listSchools } from '../../api/schools';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate, formatDateTime } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';
import { useDetailSequenceStore } from '../../stores/detail-sequence';
import ApplicantGroup from './ApplicantGroup.vue';

// Bawaan per kuota: HRD menerima dan menolak dalam batas kursi tiap kuota. "Semua pelamar" adalah daftar datar lama.
const { filters, list, pageCount, offset, load, apply } = useUrlList(
  ({ view, status, requestId, schoolId, majorId, periode, search, page, limit }) => (view === 'semua' ? listApplicants : listApplicantGroups)(
    { status, requestId, schoolId, majorId, periode, search, page, limit, sort: 'submittedAt' },
  ),
  { params: { view: 'tampilan', status: 'status', requestId: 'kuota', schoolId: 'sekolah', majorId: 'jurusan', periode: 'periode', search: 'cari' } },
);
const grouped = computed(() => filters.value.view !== 'semua');
const views = [{ value: '', label: 'Per kuota' }, { value: 'semua', label: 'Semua pelamar' }];
const filterKeys = ['status', 'requestId', 'schoolId', 'majorId', 'periode', 'search'];
const hasFilter = computed(() => filterKeys.some((key) => filters.value[key]));
const searchText = ref(filters.value.search);
function clear() {
  searchText.value = '';
  apply(Object.fromEntries(filterKeys.map((key) => [key, ''])));
}
// Di HP filter dilipat supaya daftar langsung terlihat; mulai 768px selalu tampil.
const filtersOpen = ref(false);
const activeFilters = computed(() => ['requestId', 'schoolId', 'majorId', 'periode', 'search'].filter((key) => filters.value[key]).length);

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

// Kelompok yang terbuka tetap terpasang saat daftar dimuat ulang diam-diam (setelah modal detail atau aksi massal ditutup).
const refreshKey = ref(0);
function refresh() {
  refreshKey.value += 1;
  load({ quiet: true });
}
const sequence = useDetailSequenceStore();
const remember = () => sequence.set(list.value.items.map((a) => a.id));
onUnmounted(() => sequence.set());

const nextInterview = (a) => (a.status === 'interview' && a.interviews[0]?.status === 'dijadwalkan' ? a.interviews[0].scheduledAt : null);
const place = (a) => [a.application.request.division.name, a.application.request.workshop?.name].filter(Boolean).join(', ');
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro
      description="Master List Pengajuan: pelamar dari sekolah dan kampus, dikelompokkan per kuota. Kuota yang masih punya pelamar menunggu ada di atas. Centang beberapa pelamar untuk menjadwalkan interview atau menolak sekaligus."
    />

    <section
      aria-label="Master List Pengajuan"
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
        <div
          role="group"
          aria-label="Tampilan daftar"
          class="mx-2 mb-2 flex shrink-0 rounded-md border border-garis p-0.5 md:mx-4 lg:mb-0"
        >
          <button
            v-for="v in views"
            :key="v.value"
            type="button"
            class="inline-flex h-10 items-center rounded-sm px-3 text-sm font-medium transition-colors duration-150"
            :class="filters.view === v.value ? 'bg-primer-lembut text-primer' : 'text-teks-lembut hover:bg-permukaan-2 hover:text-teks'"
            :aria-pressed="filters.view === v.value ? 'true' : 'false'"
            @click="apply({ view: v.value })"
          >
            {{ v.label }}
          </button>
        </div>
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
        class="gap-4 border-b border-garis px-4 py-4 md:grid sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.4fr)] md:px-6"
        :class="filtersOpen ? 'grid' : 'hidden'"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          label="Kuota"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.requestId"
            :options="[{ value: '', label: 'Semua kuota' }, ...options.quotas]"
            @update:model-value="apply({ requestId: $event })"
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
        <BaseField
          v-slot="field"
          label="Cari nama, nomor, atau NISN"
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
      </form>
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        :message="grouped ? 'Memuat kuota dan pelamarnya…' : 'Memuat daftar pelamar…'"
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
        :message="hasFilter ? `Tidak ada pelamar${filters.status ? ` dengan status ${statusLabel(filters.status)}` : ''} yang cocok dengan filter ini.` : 'Belum ada pelamar. Pengajuan dari sekolah dan siswa muncul di sini.'"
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
            :key="g.request.id"
          >
            <ApplicantGroup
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
          noun="kuota"
          @go="apply({ page: $event })"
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
              @click="remember"
            >
              <span
                class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span class="flex items-center justify-between gap-3">
                <StatusChip :value="a.status" />
                <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(a.application.submittedAt) }}</span>
              </span>
              <span class="font-medium text-primer">{{ a.nama }}</span>
              <span class="text-sm text-teks-lembut">{{ a.application.school.name }}, {{ a.major.name }}</span>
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
                class="align-top hover:bg-permukaan-2"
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
                    class="font-medium text-primer underline-offset-2 hover:underline"
                    @click="remember"
                  >
                    {{ a.nama }}
                  </RouterLink>
                  <span class="block font-mono text-xs text-teks-lembut">{{ a.noRegistrasiPeserta }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ a.application.school.name }}
                  <span class="block text-teks-lembut">{{ a.major.name }}</span>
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
          :total="list.total"
          noun="pelamar"
          @go="apply({ page: $event })"
        />
      </template>
    </section>
    <DetailOutlet
      list="seleksi"
      @closed="refresh"
    />
  </div>
</template>
