<script setup>
import { computed, ref } from 'vue';
import { downloadMyRecap, listMyStudents } from '../../api/my';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import { formatDate, formatMonth, formatPeriod } from '../../lib/format';
import { endingLine } from '../../lib/status';
import { today } from '../../lib/today';
import { useUrlList } from '../../lib/use-url-list';
import { useToastStore } from '../../stores/toast';

// Monitoring siswa untuk akun instansi (DESIGN.md bagian 5): siswa instansi ini yang sedang atau sudah PKL. Absensi,
// izin, lost time, dan penilaian dibuka per siswa dan diambil langsung dari DBIS.
const { filters, perPage, hasFilter, list, pageCount, load, apply, clear } = useUrlList(
  ({ status, search, page, limit, sort }) => listMyStudents({ status: status || 'aktif', search, page, limit, sort }),
  { params: { status: 'status', search: 'cari' }, sort: 'nama', limit: 24 },
);
const status = computed(() => filters.value.status || 'aktif');
// Berhenti dan Semua (2026-11-12): siswa yang dikembalikan atau mengundurkan diri tetap terlihat sebagai riwayat.
const statusOptions = [{ value: 'aktif', label: 'Sedang PKL' }, { value: 'selesai', label: 'Selesai' }, { value: 'berhenti', label: 'Berhenti' }, { value: 'semua', label: 'Semua' }];
const ENDED = ['dikembalikan', 'mengundurkan_diri'];
const isEnded = (s) => ENDED.includes(s.status);

// Hari ke berapa dari seluruh periode, dihitung dengan tanggal kalender seperti di detail siswa.
const DAY = 86400000;
const dayCount = (from, to) => Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / DAY) + 1;
function progress(student) {
  const total = dayCount(student.tanggalMasuk, student.tanggalSelesai);
  const until = isEnded(student) && student.berakhir?.tanggal && student.berakhir.tanggal < today() ? student.berakhir.tanggal : today();
  const done = Math.min(Math.max(dayCount(student.tanggalMasuk, until), 0), total);
  return { total, done, percent: Math.round((done / total) * 100) };
}
const placement = (s) => [s.division.name, s.workshop?.name].filter(Boolean).join(', ');
const emptyMessage = computed(() => {
  if (filters.value.search) return `Tidak ada siswa yang cocok dengan "${filters.value.search}".`;
  return {
    aktif: 'Belum ada siswa yang sedang PKL. Siswa tampil di sini setelah diterima dan mulai PKL.',
    selesai: 'Belum ada siswa yang menyelesaikan PKL.',
    berhenti: 'Tidak ada siswa yang berhenti sebelum PKL selesai.',
    semua: 'Belum ada siswa yang PKL.',
  }[status.value];
});

// Unduh rekap absensi (permintaan klien, review 2026-11-09) untuk semua siswa instansi ini: semua periode sekaligus, atau
// satu periode cut-off mana pun sejak siswa instansi ini pertama kali PKL (periodePertama) sampai periode berjalan.
function previousMonth(value) {
  const [y, m] = value.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
// Bulan sesudah PKL siswa terakhir berakhir tidak ditawarkan (audit 2026-11-19): unduhannya pasti kosong.
const periodOptions = computed(() => {
  const berjalan = list.value.meta?.periodeBerjalan;
  if (!berjalan) return [];
  const terakhir = list.value.meta?.periodeTerakhir;
  const current = terakhir && terakhir < berjalan ? terakhir : berjalan;
  const first = list.value.meta?.periodePertama ?? current;
  const months = [current];
  while (months.at(-1) > first && months.length < 36) months.push(previousMonth(months.at(-1)));
  return [
    { value: 'semua', label: `Semua periode (${months.length} bulan)`, range: months.length > 1 ? `${formatMonth(months.at(-1))} sampai ${formatMonth(current)}` : formatMonth(current) },
    ...months.map((value) => ({ value, label: value === berjalan ? `${formatMonth(value)} (berjalan)` : formatMonth(value) })),
  ];
});
const recapDialog = ref(false);
const recap = ref({ periode: '', saving: false, error: '' });
const toast = useToastStore();
function openRecap() {
  recap.value = { periode: 'semua', saving: false, error: '' };
  recapDialog.value = true;
}
async function downloadRecap() {
  recap.value = { ...recap.value, saving: true, error: '' };
  try {
    await downloadMyRecap(recap.value.periode);
    recapDialog.value = false;
    toast.success('Rekap absensi diunduh.');
  } catch (error) {
    recap.value = { ...recap.value, error: error.message };
  } finally {
    recap.value = { ...recap.value, saving: false };
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro description="Buka siswa untuk melihat absensi, izin, lost time, dan penilaian.">
      <BaseButton
        v-if="periodOptions.length"
        variant="secondary"
        @click="openRecap"
      >
        Unduh rekap absensi
      </BaseButton>
    </PageIntro>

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
      <ListToolbar
        :search="filters.search"
        search-label="Cari nama atau kode peserta"
        :total="list.state === 'ready' ? list.total : null"
        noun="siswa"
        @update:search="apply({ search: $event })"
      />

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
              <div class="flex items-start justify-between gap-3">
                <div class="flex min-w-0 flex-col gap-0.5">
                  <span class="text-lg font-semibold text-tautan">{{ s.nama }}</span>
                  <span class="font-mono text-sm text-teks-lembut whitespace-nowrap">{{ s.kodePeserta }}</span>
                </div>
                <StatusChip
                  :value="s.status"
                  class="shrink-0"
                />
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
                    :class="s.status === 'selesai' ? 'bg-sukses' : isEnded(s) ? 'bg-bahaya' : 'bg-tautan'"
                    :style="{ width: `${progress(s).percent}%` }"
                  />
                </div>
                <span
                  v-if="isEnded(s)"
                  class="text-sm text-bahaya"
                >
                  {{ endingLine(s.status, s.berakhir, formatDate) }}
                </span>
                <span
                  v-else
                  class="text-sm tabular-nums text-teks-lembut"
                >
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
          :per-page="perPage"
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

    <BaseDialog
      v-model:open="recapDialog"
      title="Unduh rekap absensi"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="downloadRecap"
      >
        <p class="text-base text-teks">
          Berkas Excel berisi absensi harian semua siswa instansi Anda, beserta jumlah hadir, izin, sakit, alfa, worktime, dan lost time. Pilih semua periode, atau satu bulan tertentu.
        </p>
        <InlineAlert
          v-if="recap.error"
          tone="bahaya"
        >
          {{ recap.error }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Periode"
        >
          <SelectInput
            :id="field.id"
            v-model="recap.periode"
            :options="periodOptions"
            :described-by="field.describedBy"
          />
        </BaseField>
        <p class="-mt-2 text-sm text-teks-lembut">
          {{ recap.periode === 'semua'
            ? `${periodOptions[0]?.range}. Satu berkas berisi sheet Ringkasan (total per siswa) dan satu sheet untuk setiap bulan.`
            : 'Satu sheet untuk bulan ini. Rentang tanggal periode cut-off tertulis di dalam berkas.' }}
        </p>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="recapDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="recap.saving"
            loading-text="Menyiapkan berkas…"
          >
            Unduh Excel
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
