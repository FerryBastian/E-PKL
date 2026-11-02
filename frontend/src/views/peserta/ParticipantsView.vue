<script setup>
import { computed, onMounted, ref } from 'vue';
import { listParticipants } from '../../api/participants';
import { listDivisions } from '../../api/references';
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
import { formatPeriod } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';

const { filters, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ status, divisionId, schoolId, dokumen, search, page, limit }) => listParticipants({ status, divisionId, schoolId, dokumen, search, page, limit, sort: '-createdAt' }),
  { params: { status: 'status', divisionId: 'divisi', schoolId: 'sekolah', dokumen: 'dokumen', search: 'cari' } },
);
const searchText = ref(filters.value.search);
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

const place = (p) => [p.division.name, p.workshop?.name].filter(Boolean).join(', ');
const docProgress = (p) => {
  const verified = p.documents.filter((x) => x.status === 'terverifikasi').length;
  const waiting = p.documents.filter((x) => x.status === 'diunggah').length;
  if (!p.documents.length) return 'Belum mengunggah dokumen';
  return `${verified} terverifikasi${waiting ? `, ${waiting} menunggu verifikasi` : ''}`;
};
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro
      description="Peserta yang sudah diterima. Verifikasi dokumen dan data diri, tandai Data Lengkap, lalu undang ke pembekalan."
    />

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
        <ul class="divide-y divide-garis md:hidden">
          <li
            v-for="(p, i) in list.items"
            :key="p.id"
          >
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: p.id } }"
              class="relative flex flex-col gap-1 py-4 pr-4 pl-12 hover:bg-permukaan-2"
            >
              <span
                class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span class="flex items-center justify-between gap-3">
                <StatusChip :value="p.status" />
                <span class="font-mono text-sm text-teks-lembut">{{ p.kodePeserta }}</span>
              </span>
              <span class="font-medium text-primer">{{ p.nama }}</span>
              <span class="text-sm text-teks-lembut">{{ p.school.name }}</span>
              <span class="text-sm text-teks-lembut">{{ place(p) }}</span>
              <span class="text-sm text-teks">{{ docProgress(p) }}</span>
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
                  class="sticky left-0 bg-permukaan-2 px-3 py-2 font-medium"
                >
                  Nama
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Sekolah
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Penempatan dan periode
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Dokumen
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(p, i) in list.items"
                :key="p.id"
                class="align-top hover:bg-permukaan-2"
              >
                <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                  {{ offset + i + 1 }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="p.status" />
                </td>
                <td class="sticky left-0 bg-permukaan px-3 py-2">
                  <RouterLink
                    :to="{ name: 'peserta-detail', params: { id: p.id } }"
                    class="font-medium text-primer underline-offset-2 hover:underline"
                  >
                    {{ p.nama }}
                  </RouterLink>
                  <span class="block font-mono text-xs text-teks-lembut">{{ p.kodePeserta }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ p.school.name }}
                  <span class="block text-teks-lembut">{{ p.major.name }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ place(p) }}
                  <span class="block tabular-nums text-teks-lembut">{{ formatPeriod(p.tanggalMasuk, p.tanggalSelesai) }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ docProgress(p) }}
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
    <DetailOutlet
      list="peserta"
      @closed="load"
    />
  </div>
</template>
