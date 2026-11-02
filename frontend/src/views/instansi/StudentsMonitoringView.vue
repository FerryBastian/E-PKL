<script setup>
import { computed, ref } from 'vue';
import { listMyStudents } from '../../api/my';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate, formatPeriod } from '../../lib/format';
import { today } from '../../lib/today';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';

// Monitoring siswa untuk akun instansi (DESIGN.md bagian 5): siswa instansi ini yang sedang atau sudah PKL. Absensi,
// izin, lost time, dan penilaian dibuka per siswa dan diambil langsung dari DBIS.
const auth = useAuthStore();
const school = computed(() => auth.user?.school);

const { filters, hasFilter, list, pageCount, load, apply, clear } = useUrlList(
  ({ status, search, page, limit, sort }) => listMyStudents({ status: status || 'aktif', search, page, limit, sort }),
  { params: { status: 'status', search: 'cari' }, sort: 'nama', limit: 24 },
);
const searchText = ref(filters.value.search);
const status = computed(() => filters.value.status || 'aktif');
const statusOptions = [{ value: 'aktif', label: 'Sedang PKL' }, { value: 'selesai', label: 'Selesai' }];

// Hari ke berapa dari seluruh periode, dihitung dengan tanggal kalender seperti di detail siswa.
const DAY = 86400000;
const dayCount = (from, to) => Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / DAY) + 1;
function progress(student) {
  const total = dayCount(student.tanggalMasuk, student.tanggalSelesai);
  const done = Math.min(Math.max(dayCount(student.tanggalMasuk, today()), 0), total);
  return { total, done, percent: Math.round((done / total) * 100) };
}
const placement = (s) => [s.division.name, s.workshop?.name].filter(Boolean).join(', ');
const emptyMessage = computed(() => {
  if (filters.value.search) return `Tidak ada siswa yang cocok dengan "${filters.value.search}".`;
  return status.value === 'aktif'
    ? 'Belum ada siswa yang sedang PKL. Siswa tampil di sini setelah diterima dan mulai PKL.'
    : 'Belum ada siswa yang menyelesaikan PKL.';
});
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro
      :description="`Siswa ${school?.name ?? 'instansi Anda'} yang PKL di perusahaan. Buka siswa untuk melihat absensi, izin, lost time, dan penilaian dari DBIS.`"
    />

    <section
      aria-label="Siswa PKL"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StatusTabs
        :model-value="status"
        :options="statusOptions"
        :counts="list.meta?.statusCounts"
        :include-all="false"
        label="Tampilkan siswa"
        class="border-b border-garis"
        @update:model-value="apply({ status: $event === 'aktif' ? '' : $event, search: filters.search })"
      />
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:items-end md:px-6"
        role="search"
        @submit.prevent="apply({ status: filters.status, search: searchText.trim() })"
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
        message="Memuat siswa…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar siswa tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
          v-if="hasFilter && filters.search"
          variant="secondary"
          @click="clear"
        >
          Hapus pencarian
        </BaseButton>
      </StateMessage>
      <template v-else>
        <ul class="grid gap-4 p-4 md:grid-cols-2 md:p-6 xl:grid-cols-3">
          <li
            v-for="s in list.items"
            :key="s.id"
          >
            <RouterLink
              :to="{ name: 'monitoring-siswa-detail', params: { id: s.id } }"
              class="flex h-full flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 transition-colors duration-150 hover:border-garis-kuat hover:bg-permukaan-2 md:p-5"
            >
              <div class="flex flex-col gap-0.5">
                <span class="text-lg font-semibold text-primer">{{ s.nama }}</span>
                <span class="font-mono text-sm text-teks-lembut">{{ s.kodePeserta }}</span>
              </div>
              <dl class="grid gap-1 text-sm">
                <div class="flex gap-2">
                  <dt class="w-24 shrink-0 text-teks-lembut">
                    Penempatan
                  </dt>
                  <dd class="text-teks">
                    {{ placement(s) }}
                  </dd>
                </div>
                <div class="flex gap-2">
                  <dt class="w-24 shrink-0 text-teks-lembut">
                    Periode
                  </dt>
                  <dd class="tabular-nums text-teks">
                    {{ formatPeriod(s.tanggalMasuk, s.tanggalSelesai) }}
                  </dd>
                </div>
              </dl>
              <div class="mt-auto flex flex-col gap-1.5">
                <div
                  class="h-2 overflow-hidden rounded-full bg-permukaan-2"
                  aria-hidden="true"
                >
                  <div
                    class="h-full rounded-full"
                    :class="s.status === 'selesai' ? 'bg-sukses' : 'bg-primer'"
                    :style="{ width: `${progress(s).percent}%` }"
                  />
                </div>
                <span class="text-sm tabular-nums text-teks-lembut">
                  {{ s.status === 'selesai'
                    ? `Selesai ${formatDate(s.tanggalSelesai)}`
                    : `Hari ke-${progress(s).done} dari ${progress(s).total}` }}
                </span>
              </div>
            </RouterLink>
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :total="list.total"
          noun="siswa"
          @go="apply({ status: filters.status, search: filters.search, page: $event })"
        />
      </template>
    </section>
    <DetailOutlet
      list="monitoring-siswa"
      @closed="load"
    />
  </div>
</template>
