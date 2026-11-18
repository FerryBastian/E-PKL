<script setup>
import { computed, ref } from 'vue';
import { listRequestGroups, listRequests } from '../../api/requests';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import ViewToggle from '../../components/ViewToggle.vue';
import { formatDate, formatPeriod } from '../../lib/format';
import { requestTypeLabels, statusLabel } from '../../lib/status';
import { useQueryDialog } from '../../lib/use-query-dialog';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import RequestDivision from './RequestDivision.vue';
import RequestFormDialog from './RequestFormDialog.vue';
import RequestPanel from './RequestPanel.vue';
import RequestRows from './RequestRows.vue';

const auth = useAuthStore();
const isDivisi = auth.hasRole('divisi');
const statusOptions = ['draft', 'diajukan', 'perlu_revisi', 'disetujui', 'ditolak', 'dibuka', 'terpenuhi'].map((value) => ({ value, label: statusLabel(value) }));

// HRD dan admin melihat per divisi secara bawaan (permintaan pengguna 2026-11-16, seperti modal surat permohonan), dengan
// pilihan Semua kuota untuk tabel datar. Akun Divisi hanya punya satu divisi, jadi tetap daftar biasa.
const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ view, status, search, page, limit, sort }) => (isDivisi || view === 'semua'
    ? listRequests({ status, search, page, limit, sort })
    : listRequestGroups({ status, search, page, limit })),
  // Urutan prioritas (permintaan pengguna 2026-11-14): yang masih berjalan (Dibuka, Disetujui, Diajukan, Perlu Revisi, Draft)
  // di atas, yang sudah Terpenuhi atau Ditolak di bawah, dan terbaru dulu di tiap status. Dihitung di server.
  { params: { view: 'tampilan', status: 'status', search: 'cari' }, sort: 'prioritas' },
);
const grouped = computed(() => !isDivisi && filters.value.view !== 'semua');
const views = [{ value: '', label: 'Per divisi' }, { value: 'semua', label: 'Semua kebutuhan' }];
const refreshKey = ref(0);
function refresh() {
  refreshKey.value += 1;
  load({ quiet: true });
}
const { open: formOpen } = useQueryDialog('baru');
if (!isDivisi) formOpen.value = false;
const place = (r) => r.workshop?.name || 'Semua workshop';

// Kuota yang deskripsinya tampil di panel samping (HRD/admin). Klik baris yang sama menutup panel.
const selected = ref(null);
function select(r) {
  selected.value = selected.value?.id === r.id ? null : r;
}
function sync(r) {
  if (selected.value?.id === r.id) selected.value = r;
}

const emptyMessage = computed(() => {
  if (hasFilter.value) return 'Tidak ada pengajuan yang cocok dengan filter ini.';
  return isDivisi
    ? 'Belum ada pengajuan kebutuhan. Buat pengajuan pertama untuk divisi Anda.'
    : 'Belum ada pengajuan kebutuhan dari Divisi.';
});
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro
      v-if="isDivisi"
      description="Program PKL dibuka HRD setelah pengajuan disetujui."
    >
      <BaseButton @click="formOpen = true">
        Ajukan kebutuhan
      </BaseButton>
    </PageIntro>

    <!-- Mulai 1696px panel deskripsi menempel di kanan daftar; di bawahnya panel menjadi lembar dari kanan. -->
    <div class="flex items-start gap-4">
      <section
        aria-label="Daftar pengajuan kebutuhan"
        class="min-w-0 flex-1 rounded-lg border border-garis bg-permukaan"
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
          :search-label="isDivisi ? 'Cari nomor atau workshop' : 'Cari nomor, divisi, atau workshop'"
          :total="list.state === 'ready' ? list.total : null"
          :noun="grouped ? 'divisi' : 'pengajuan'"
          @update:search="apply({ search: $event })"
        >
          <template
            v-if="!isDivisi"
            #end
          >
            <ViewToggle
              :model-value="filters.view"
              :options="views"
              @update:model-value="apply({ view: $event })"
            />
          </template>
        </ListToolbar>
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
          <!-- Divisi: satu daftar baris dua tingkat di semua lebar layar, seperti kartu antrean di Beranda. Workshop menjadi
             judul baris karena itulah pembeda antarpengajuan satu divisi; nomor, jumlah, jenis, dan periode di bawahnya.
             HRD memakai kelompok per divisi atau tabel Semua kuota, dengan deskripsi kuota di panel samping. -->
          <ul
            v-if="grouped"
            class="divide-y divide-garis"
          >
            <li
              v-for="(g, i) in list.items"
              :key="g.division.id"
              data-grup
            >
              <RequestDivision
                :group="g"
                :filters="filters"
                :default-open="i === 0 && filters.page === 1"
                :refresh-key="refreshKey"
                :selected-id="selected?.id ?? null"
                @select="select"
                @sync="sync"
              />
            </li>
          </ul>
          <RequestRows
            v-else-if="!isDivisi"
            :items="list.items"
            :offset="offset"
            :selected-id="selected?.id ?? null"
            @select="select"
            @sync="sync"
          />
          <ul
            v-if="isDivisi"
            class="divide-y divide-garis"
          >
            <li
              v-for="(r, i) in list.items"
              :key="r.id"
            >
              <RouterLink
                :to="{ name: 'kebutuhan-detail', params: { id: r.id } }"
                class="relative flex flex-col gap-2 py-4 pr-4 pl-12 hover:bg-permukaan-2 md:flex-row md:items-start md:justify-between md:gap-6 md:pr-6 md:pl-16"
              >
                <span
                  class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar md:left-6"
                  aria-hidden="true"
                >{{ offset + i + 1 }}</span>
                <span class="flex min-w-0 flex-col gap-0.5 max-md:order-2">
                  <span class="text-base font-semibold text-tautan">{{ place(r) }}</span>
                  <span class="text-sm text-teks-lembut">
                    <span :class="{ 'font-mono': r.nomor }">{{ r.nomor || 'Belum bernomor' }}</span>, {{ r.jumlah }} peserta, {{ requestTypeLabels[r.jenis] }}
                  </span>
                  <span class="text-sm tabular-nums text-teks-lembut">
                    {{ formatPeriod(r.periodeMulai, r.periodeSelesai) || 'Periode belum diisi' }}, diperbarui {{ formatDate(r.updatedAt) }}
                  </span>
                </span>
                <span class="flex shrink-0 flex-col items-start gap-1 max-md:order-1 md:items-end">
                  <StatusChip :value="r.status" />
                  <span
                    v-if="r.pendaftaranDitutup"
                    class="text-sm text-teks-lembut"
                  >Pendaftaran ditutup</span>
                </span>
              </RouterLink>
            </li>
          </ul>
          <ListPager
            :page="filters.page"
            :page-count="pageCount"
            :per-page="perPage"
            :page-sizes="pageSizes"
            :total="list.total"
            :noun="grouped ? 'divisi' : 'pengajuan'"
            @go="apply({ page: $event })"
            @size="setPerPage"
          />
        </template>
      </section>
      <RequestPanel
        v-if="!isDivisi"
        :request="selected"
        @close="selected = null"
      />
    </div>
    <RequestFormDialog
      v-if="isDivisi"
      v-model:open="formOpen"
      @saved="load"
    />
    <DetailOutlet
      list="kebutuhan"
      @closed="refresh"
    />
  </div>
</template>
