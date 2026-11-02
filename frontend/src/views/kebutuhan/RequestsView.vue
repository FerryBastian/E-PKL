<script setup>
import { computed, ref } from 'vue';
import { listRequests } from '../../api/requests';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate, formatPeriod } from '../../lib/format';
import { requestTypeLabels, statusLabel } from '../../lib/status';
import { useQueryDialog } from '../../lib/use-query-dialog';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import RequestFormDialog from './RequestFormDialog.vue';

const auth = useAuthStore();
const isDivisi = auth.hasRole('divisi');
const statusOptions = ['draft', 'diajukan', 'perlu_revisi', 'disetujui', 'ditolak', 'dibuka', 'terpenuhi'].map((value) => ({ value, label: statusLabel(value) }));

const { filters, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ status, search, page, limit, sort }) => listRequests({ status, search, page, limit, sort }),
  { params: { status: 'status', search: 'cari' }, sort: '-updatedAt' },
);
const searchText = ref(filters.value.search);
const { open: formOpen } = useQueryDialog('baru');
if (!isDivisi) formOpen.value = false;
const place = (r) => [isDivisi ? null : r.division.name, r.workshop?.name].filter(Boolean).join(', ') || 'Semua workshop';

const emptyMessage = computed(() => {
  if (hasFilter.value) return 'Tidak ada pengajuan yang cocok dengan filter ini.';
  return isDivisi
    ? 'Belum ada pengajuan kebutuhan. Buat pengajuan pertama untuk divisi Anda.'
    : 'Belum ada pengajuan kebutuhan dari Divisi.';
});
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro :description="isDivisi ? 'Pengajuan kebutuhan peserta PKL dari divisi Anda. Kuota dibuka HRD setelah pengajuan disetujui.' : 'Pengajuan kebutuhan PKL dari semua divisi. Tinjau yang Diajukan, lalu buka kuotanya setelah disetujui.'">
      <BaseButton
        v-if="isDivisi"
        @click="formOpen = true"
      >
        Ajukan kebutuhan
      </BaseButton>
    </PageIntro>

    <section
      aria-label="Daftar pengajuan kebutuhan"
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
      <form
        class="flex flex-col gap-3 border-b border-garis px-4 py-3 sm:flex-row sm:items-end md:px-6"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          :label="isDivisi ? 'Cari nomor atau workshop' : 'Cari nomor, divisi, atau workshop'"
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
        message="Memuat daftar pengajuan…"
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
        :message="emptyMessage"
      >
        <BaseButton
          v-if="hasFilter"
          variant="secondary"
          @click="clear"
        >
          Hapus filter
        </BaseButton>
        <BaseButton
          v-else-if="isDivisi"
          @click="formOpen = true"
        >
          Ajukan kebutuhan
        </BaseButton>
      </StateMessage>

      <template v-else>
        <ul class="divide-y divide-garis md:hidden">
          <li
            v-for="(r, i) in list.items"
            :key="r.id"
          >
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: r.id } }"
              class="relative flex flex-col gap-1 py-4 pr-4 pl-12 hover:bg-permukaan-2"
            >
              <span
                class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span class="flex items-center justify-between gap-3">
                <StatusChip :value="r.status" />
                <span
                  class="text-sm text-teks-lembut"
                  :class="{ 'font-mono': r.nomor }"
                >{{ r.nomor || 'Belum bernomor' }}</span>
              </span>
              <span class="font-medium text-primer">{{ place(r) }}</span>
              <span class="text-sm text-teks-lembut">{{ r.jumlah }} peserta, {{ requestTypeLabels[r.jenis] }}</span>
              <span
                v-if="r.periodeMulai"
                class="text-sm tabular-nums text-teks-lembut"
              >{{ formatPeriod(r.periodeMulai, r.periodeSelesai) }}</span>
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
                  Status
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Nomor
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  {{ isDivisi ? 'Workshop' : 'Divisi dan workshop' }}
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 text-right font-medium"
                >
                  Jumlah
                </th>
                <th
                  scope="col"
                  class="hidden px-3 py-2 font-medium lg:table-cell"
                >
                  Periode
                </th>
                <th
                  scope="col"
                  class="hidden px-3 py-2 font-medium lg:table-cell"
                >
                  Diperbarui
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(r, i) in list.items"
                :key="r.id"
                class="align-top hover:bg-permukaan-2"
              >
                <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                  {{ offset + i + 1 }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="r.status" />
                  <span
                    v-if="r.pendaftaranDitutup"
                    class="mt-1 block text-teks-lembut"
                  >Pendaftaran ditutup</span>
                </td>
                <td class="whitespace-nowrap px-3 py-2">
                  <RouterLink
                    :to="{ name: 'kebutuhan-detail', params: { id: r.id } }"
                    class="text-primer underline-offset-2 hover:underline"
                    :class="{ 'font-mono': r.nomor }"
                  >
                    {{ r.nomor || 'Belum bernomor' }}
                  </RouterLink>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ place(r) }}
                </td>
                <td class="px-3 py-2 text-right tabular-nums text-teks">
                  {{ r.jumlah }}
                </td>
                <td class="hidden px-3 py-2 tabular-nums text-teks lg:table-cell">
                  {{ formatPeriod(r.periodeMulai, r.periodeSelesai) || 'Belum diisi' }}
                </td>
                <td class="hidden whitespace-nowrap px-3 py-2 tabular-nums text-teks lg:table-cell">
                  {{ formatDate(r.updatedAt) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :total="list.total"
          noun="pengajuan"
          @go="apply({ page: $event })"
        />
      </template>
    </section>
    <RequestFormDialog
      v-if="isDivisi"
      v-model:open="formOpen"
      @saved="load"
    />
    <DetailOutlet
      list="kebutuhan"
      @closed="load"
    />
  </div>
</template>
