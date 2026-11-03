<script setup>
import { computed, ref } from 'vue';
import { listEvaluations } from '../../api/evaluations';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate } from '../../lib/format';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';

// Penilaian akhir dan sertifikat (workflow bagian 11). Peserta masuk daftar sejak 14 hari sebelum tanggal selesai.
// Divisi mengisi nilai peserta divisinya; HRD memverifikasi lalu sertifikat terbit, atau mengembalikan untuk diperbaiki.
const auth = useAuthStore();
const isDivisi = auth.hasRole('divisi');
const { filters, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ status, search, page, limit, sort }) => listEvaluations({ status, search, page, limit, sort }),
  { params: { status: 'status', search: 'cari' }, sort: 'tanggalSelesai' },
);
const searchText = ref(filters.value.search);
const statusOptions = [
  { value: 'belum_dinilai', label: 'Belum Dinilai' },
  { value: 'menunggu_verifikasi', label: 'Menunggu Verifikasi' },
  { value: 'perlu_perbaikan', label: 'Perlu Perbaikan' },
  { value: 'siap_diunduh', label: 'Siap Diunduh' },
];
const place = (p) => [p.division.name, p.workshop?.name].filter(Boolean).join(', ');
const intro = isDivisi
  ? 'Peserta divisi Anda yang selesai dalam 14 hari atau sudah selesai. Isi nilai akhirnya supaya HRD bisa menerbitkan sertifikat.'
  : 'Nilai akhir dari Divisi untuk peserta yang hampir atau sudah selesai. Verifikasi nilainya untuk menerbitkan sertifikat, atau kembalikan bila perlu diperbaiki.';
const emptyMessage = computed(() => (hasFilter.value
  ? 'Tidak ada peserta yang cocok dengan filter ini.'
  : 'Belum ada peserta yang perlu dinilai. Peserta muncul di sini 14 hari sebelum tanggal selesai PKL.'));
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro :description="intro" />

    <section
      aria-label="Penilaian peserta"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StatusTabs
        :model-value="filters.status"
        :options="statusOptions"
        :counts="list.meta?.statusCounts"
        label="Tampilkan penilaian"
        class="border-b border-garis"
        @update:model-value="apply({ status: $event })"
      />
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:items-end md:px-6"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          label="Cari nama atau kode peserta"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
              class="sm:w-72"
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
        message="Memuat penilaian…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar penilaian tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
        :message="emptyMessage"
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
              :to="{ name: 'penilaian-detail', params: { participantId: p.id } }"
              class="relative flex flex-col gap-1 py-4 pr-4 pl-12 hover:bg-permukaan-2"
            >
              <span
                class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span class="flex items-center justify-between gap-3">
                <StatusChip :value="p.statusPenilaian" />
                <span class="text-sm tabular-nums text-teks-lembut">{{ p.evaluation ? `Nilai ${p.evaluation.nilaiAkhir}` : '' }}</span>
              </span>
              <span class="font-medium text-primer">{{ p.nama }}</span>
              <span class="text-sm text-teks-lembut">{{ p.school.name }}</span>
              <span class="text-sm text-teks-lembut">{{ place(p) }}, selesai {{ formatDate(p.tanggalSelesai) }}</span>
            </RouterLink>
          </li>
        </ul>
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full text-left text-sm">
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
                  Peserta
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
                  Penempatan
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Selesai
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Status
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 text-right font-medium"
                >
                  Nilai akhir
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
                  <RouterLink
                    :to="{ name: 'penilaian-detail', params: { participantId: p.id } }"
                    class="font-medium text-primer underline-offset-2 hover:underline"
                  >
                    {{ p.nama }}
                  </RouterLink>
                  <span class="block font-mono text-teks-lembut">{{ p.kodePeserta }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ p.school.name }}
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ place(p) }}
                </td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                  {{ formatDate(p.tanggalSelesai) }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="p.statusPenilaian" />
                </td>
                <td class="px-3 py-2 text-right font-semibold tabular-nums text-teks">
                  {{ p.evaluation?.nilaiAkhir ?? '–' }}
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
      list="penilaian"
      @closed="load"
    />
  </div>
</template>
