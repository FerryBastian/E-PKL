<script setup>
import { listApplicants } from '../api/applicants';
import { dashboardSummary } from '../api/dashboard';
import { listExtensions } from '../api/extensions';
import { listOutbox } from '../api/notifications';
import { listParticipants } from '../api/participants';
import { listRequests } from '../api/requests';
import { expiringMou, pendingMou } from '../api/schools';
import { computed, onMounted, reactive, ref } from 'vue';
import Calendar from '@carbon/icons/es/calendar/20';
import Education from '@carbon/icons/es/education/20';
import Events from '@carbon/icons/es/events/20';
import Identification from '@carbon/icons/es/identification/20';
import ListChecked from '@carbon/icons/es/list--checked/20';
import Email from '@carbon/icons/es/email/20';
import Report from '@carbon/icons/es/report/20';
import TaskApproved from '@carbon/icons/es/task--approved/20';
import QueueCard from '../components/QueueCard.vue';
import { formatDate, formatDateLong, formatDateTime, formatNumber } from '../lib/format';
import { useAuthStore } from '../stores/auth';

// Beranda menjawab "apa yang menunggu saya?" (DESIGN.md bagian 5). Antrean lain menyusul sesuai fase.
const auth = useAuthStore();
const isStaff = auth.hasRole('admin', 'hrd');
const isDivisi = auth.hasRole('divisi');

const requestsWith = (status, sort) => async () => {
  const { items, meta } = await listRequests({ status, limit: 5, sort });
  return { items, total: meta.total };
};
const loadExpiring = async () => {
  const items = await expiringMou(90);
  return { items, total: items.length };
};
const loadPendingMou = async () => {
  const { items, meta } = await pendingMou({ limit: 5 });
  return { items, total: meta.total };
};
const loadFailed = async () => {
  const { items, meta } = await listOutbox({ status: 'failed', limit: 5, sort: '-updatedAt' });
  return { items, total: meta.total };
};
const applicantsWith = (status) => async () => {
  const { items, meta } = await listApplicants({ status, limit: 5, sort: 'submittedAt' });
  return { items, total: meta.total };
};
const nextInterview = (a) => a.interviews[0]?.status === 'dijadwalkan' ? a.interviews[0].scheduledAt : null;
const loadDocuments = async () => {
  const { items, meta } = await listParticipants({ dokumen: 'menunggu', limit: 5, sort: 'updatedAt' });
  return { items, total: meta.total };
};
const loadNeedOrientation = async () => {
  const { items, meta } = await listParticipants({ pembekalan: 'belum', limit: 5, sort: 'tanggalMasuk' });
  return { items, total: meta.total };
};
const extensionsWith = (status) => async () => {
  const { items, meta } = await listExtensions({ status, limit: 5, sort: 'createdAt' });
  return { items, total: meta.total };
};
const loadEndingSoon = async () => {
  const { items, meta } = await listParticipants({ selesaiDalam: 14, limit: 5, sort: 'tanggalMasuk' });
  return { items, total: meta.total };
};
const requestTitle = (r) => [r.division.name, r.workshop?.name].filter(Boolean).join(', ');

// Contoh ENERGY 2 untuk HRD/admin: pita ringkasan berlatar nav dengan empat angka kunci dari /dashboard/summary.
// Setiap angka menaut ke daftar yang sudah tersaring.
const overview = ref({ state: 'loading', data: null });
onMounted(async () => {
  if (!isStaff) return;
  try {
    overview.value = { state: 'ready', data: await dashboardSummary() };
  } catch {
    overview.value = { state: 'error', data: null };
  }
});
const countOf = (rows, status) => rows.find((r) => r.status === status)?.total ?? 0;
const metrics = computed(() => {
  const d = overview.value.data;
  if (!d) return [];
  const masuk = countOf(d.pelamar, 'pengajuan_masuk');
  const interview = countOf(d.pelamar, 'interview');
  return [
    { label: 'Kursi tersisa', value: d.kuota.sisa, hint: `di ${d.kuota.pengajuan} kuota yang dibuka`, to: { name: 'kebutuhan', query: { status: 'dibuka' } } },
    { label: 'Pelamar perlu diproses', value: masuk + interview, hint: `${masuk} pengajuan masuk, ${interview} interview`, to: { name: 'seleksi', query: { status: 'pengajuan_masuk' } } },
    { label: 'Peserta aktif', value: countOf(d.peserta, 'aktif'), hint: `${d.akanSelesai.total} selesai dalam ${d.akanSelesai.hari} hari`, to: { name: 'peserta', query: { status: 'aktif' } } },
    { label: 'Dokumen menunggu verifikasi', value: d.dokumen.menungguVerifikasi, hint: `${d.dokumen.ditolak} ditolak, menunggu unggah ulang`, to: { name: 'peserta', query: { dokumen: 'menunggu' } } },
  ];
});

// Kalimat pembuka menjumlahkan isi antrean setelah semuanya selesai dimuat. Angkanya harus sama dengan jumlah QueueCard
// per peran di template; bila lebih, kalimat tertahan di "Memuat antrean…".
const queueCount = isStaff ? 10 : isDivisi ? 4 : 0;
const totals = reactive({});
const onLoaded = (key, total) => { totals[key] = total; };
const summary = computed(() => {
  const values = Object.values(totals);
  if (!queueCount || values.length < queueCount) return '';
  const waiting = values.reduce((sum, n) => sum + n, 0);
  if (!waiting) return 'Tidak ada yang menunggu tindakan Anda saat ini.';
  return `Ada ${formatNumber(waiting)} hal yang perlu Anda tangani di ${values.filter(Boolean).length} antrean di bawah.`;
});
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <section
      v-if="isStaff"
      class="on-nav rounded-lg bg-nav p-5 text-nav-teks md:p-7"
      aria-labelledby="judul-ringkasan"
    >
      <div class="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p
            v-if="overview.data"
            class="text-sm text-nav-lembut"
          >
            {{ formatDateLong(overview.data.tanggal) }}
          </p>
          <h2
            id="judul-ringkasan"
            class="text-2xl font-semibold text-white"
          >
            Halo, {{ auth.user.name }}
          </h2>
        </div>
        <p
          class="max-w-xl text-sm text-nav-lembut lg:text-right"
          aria-live="polite"
        >
          {{ summary || 'Memuat antrean…' }}
        </p>
      </div>
      <p
        v-if="overview.state === 'error'"
        class="mt-5 text-sm text-nav-lembut"
      >
        Ringkasan angka tidak dapat dimuat. Antrean di bawah tetap bisa dipakai.
      </p>
      <ul
        v-else
        class="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4"
      >
        <li
          v-for="m in metrics"
          :key="m.label"
        >
          <RouterLink
            :to="m.to"
            class="flex h-full flex-col gap-1 rounded-md bg-nav-panel p-3 transition-colors md:p-4 duration-150 hover:ring-1 hover:ring-nav-lembut"
          >
            <span class="text-sm text-nav-lembut">{{ m.label }}</span>
            <span class="text-2xl font-semibold tabular-nums text-white md:text-3xl">{{ formatNumber(m.value) }}</span>
            <span class="text-sm text-nav-lembut">{{ m.hint }}</span>
          </RouterLink>
        </li>
        <li
          v-if="overview.state === 'loading'"
          class="text-sm text-nav-lembut"
        >
          Memuat ringkasan…
        </li>
      </ul>
    </section>
    <p
      v-else
      class="text-base text-teks-lembut"
    >
      Halo, {{ auth.user.name }}.{{ summary ? ` ${summary}` : '' }}
    </p>

    <!-- Kartu sebaris sama tinggi (grid meregangkan isinya); antrean kosong pindah ke akhir lewat order-last. -->
    <div class="grid gap-4 lg:gap-6 xl:grid-cols-2">
      <template v-if="isStaff">
        <QueueCard
          title="Perpanjangan menunggu persetujuan HRD"
          tone="warn"
          :icon="Calendar"
          :load="extensionsWith('disetujui_divisi')"
          :to="{ name: 'perpanjangan' }"
          link-label="Buka Perpanjangan"
          loading-message="Memuat pengajuan perpanjangan…"
          empty-message="Tidak ada perpanjangan yang menunggu persetujuan HRD."
          @loaded="onLoaded('Perpanjangan menunggu persetujuan HRD', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'perpanjangan' }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.participant.nama }}, {{ item.participant.division.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Sampai {{ formatDate(item.tanggalSelesaiBaru) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Pelamar baru belum diproses"
          tone="warn"
          :icon="TaskApproved"
          :load="applicantsWith('pengajuan_masuk')"
          :to="{ name: 'seleksi', query: { status: 'pengajuan_masuk' } }"
          link-label="Buka di Seleksi pelamar"
          loading-message="Memuat pelamar baru…"
          empty-message="Tidak ada pelamar baru yang menunggu dijadwalkan interview."
          @loaded="onLoaded('Pelamar baru belum diproses', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'seleksi-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.nama }}, {{ item.application.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Diajukan {{ formatDate(item.application.submittedAt) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Tahap interview"
          tone="info"
          :icon="TaskApproved"
          :load="applicantsWith('interview')"
          :to="{ name: 'seleksi', query: { status: 'interview' } }"
          link-label="Buka di Seleksi pelamar"
          loading-message="Memuat pelamar tahap interview…"
          empty-message="Tidak ada pelamar di tahap interview."
          @loaded="onLoaded('Tahap interview', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'seleksi-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.nama }}, {{ item.application.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">{{ nextInterview(item) ? `Interview ${formatDateTime(nextInterview(item))}` : 'Menunggu keputusan' }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Dokumen peserta menunggu verifikasi"
          tone="warn"
          :icon="Identification"
          :load="loadDocuments"
          :to="{ name: 'peserta', query: { dokumen: 'menunggu' } }"
          link-label="Buka di Master Data"
          loading-message="Memuat dokumen yang menunggu verifikasi…"
          empty-message="Tidak ada dokumen peserta yang menunggu verifikasi."
          @loaded="onLoaded('Dokumen peserta menunggu verifikasi', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.nama }}, {{ item.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">{{ item.documents.filter((x) => x.status === 'diunggah').length }} dokumen baru</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Data lengkap, belum diundang pembekalan"
          tone="warn"
          :icon="Events"
          :load="loadNeedOrientation"
          :to="{ name: 'pembekalan' }"
          link-label="Buka Pembekalan"
          loading-message="Memuat peserta yang menunggu pembekalan…"
          empty-message="Semua peserta Data Lengkap sudah diundang pembekalan."
          @loaded="onLoaded('Data lengkap, belum diundang pembekalan', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.nama }}, {{ item.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Mulai PKL {{ formatDate(item.tanggalMasuk) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Pengajuan kebutuhan menunggu review"
          tone="warn"
          :icon="ListChecked"
          :load="requestsWith('diajukan', 'submittedAt')"
          :to="{ name: 'kebutuhan', query: { status: 'diajukan' } }"
          loading-message="Memuat pengajuan yang menunggu review…"
          empty-message="Tidak ada pengajuan yang menunggu review."
          @loaded="onLoaded('Pengajuan kebutuhan menunggu review', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ requestTitle(item) }}, {{ item.jumlah }} peserta</span>
              <span class="font-mono text-sm text-teks-lembut">{{ item.nomor }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Disetujui, kuota belum dibuka"
          tone="info"
          :icon="ListChecked"
          :load="requestsWith('disetujui', 'updatedAt')"
          :to="{ name: 'kebutuhan', query: { status: 'disetujui' } }"
          loading-message="Memuat pengajuan yang sudah disetujui…"
          empty-message="Semua pengajuan yang disetujui sudah dibuka kuotanya."
          @loaded="onLoaded('Disetujui, kuota belum dibuka', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ requestTitle(item) }}, {{ item.jumlah }} peserta</span>
              <span class="text-sm tabular-nums text-teks-lembut">Mulai {{ formatDate(item.periodeMulai) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="MOU dari instansi menunggu validasi"
          tone="warn"
          :icon="Education"
          :load="loadPendingMou"
          :to="{ name: 'sekolah', query: { mou: 'tidak_aktif' } }"
          link-label="Buka Sekolah dan MOU"
          loading-message="Memuat MOU yang menunggu validasi…"
          empty-message="Tidak ada MOU dari instansi yang menunggu validasi."
          @loaded="onLoaded('MOU dari instansi menunggu validasi', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'sekolah-detail', params: { id: item.school.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Diunggah {{ formatDate(item.createdAt) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="MOU berakhir dalam 90 hari"
          tone="warn"
          :icon="Education"
          :load="loadExpiring"
          :to="{ name: 'sekolah', query: { mou: 'akan_berakhir' } }"
          link-label="Buka di Sekolah dan MOU"
          loading-message="Memuat MOU yang akan berakhir…"
          empty-message="Tidak ada MOU yang berakhir dalam 90 hari ke depan."
          @loaded="onLoaded('MOU berakhir dalam 90 hari', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'sekolah-detail', params: { id: item.school.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Berakhir {{ formatDate(item.tanggalBerakhir) }}, {{ item.sisaHari }} hari lagi</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Pesan keluar gagal"
          tone="bahaya"
          :icon="Email"
          :load="loadFailed"
          :to="{ name: 'pesan-keluar', query: { status: 'failed' } }"
          link-label="Buka di Pesan keluar"
          loading-message="Memuat pesan keluar yang gagal…"
          empty-message="Tidak ada pesan keluar yang gagal. Email yang sudah masuk antrean terkirim atau masih menunggu giliran."
          @loaded="onLoaded('Pesan keluar gagal', $event)"
        >
          <template #item="{ item }">
            <div class="flex flex-col gap-0.5 px-4 py-3 md:px-6">
              <span class="text-sm font-medium text-teks">{{ item.subject }}</span>
              <span class="break-all text-sm text-teks-lembut">{{ item.recipient }}</span>
              <span class="text-xs tabular-nums text-teks-samar">Terakhir dicoba {{ formatDateTime(item.updatedAt) }}</span>
            </div>
          </template>
        </QueueCard>
      </template>

      <template v-else-if="isDivisi">
        <QueueCard
          title="Perpanjangan menunggu persetujuan Anda"
          tone="warn"
          :icon="Calendar"
          :load="extensionsWith('diajukan')"
          :to="{ name: 'perpanjangan' }"
          link-label="Buka Perpanjangan"
          loading-message="Memuat pengajuan perpanjangan…"
          empty-message="Tidak ada perpanjangan yang menunggu persetujuan divisi Anda."
          @loaded="onLoaded('Perpanjangan menunggu persetujuan Anda', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'perpanjangan' }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.participant.nama }}, {{ item.participant.division.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Sampai {{ formatDate(item.tanggalSelesaiBaru) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Peserta selesai dalam 14 hari"
          tone="info"
          :icon="Report"
          :load="loadEndingSoon"
          :to="{ name: 'laporan' }"
          link-label="Buka Data PKL"
          loading-message="Memuat peserta yang akan selesai…"
          empty-message="Tidak ada peserta divisi Anda yang selesai dalam 14 hari."
          @loaded="onLoaded('Peserta selesai dalam 14 hari', $event)"
        >
          <template #item="{ item }">
            <div class="flex flex-col gap-0.5 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
              <span class="text-sm font-medium text-teks">{{ item.nama }}, {{ item.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Selesai {{ formatDate(item.tanggalSelesai) }}</span>
            </div>
          </template>
        </QueueCard>

        <QueueCard
          title="Pengajuan perlu revisi"
          tone="warn"
          :icon="ListChecked"
          :load="requestsWith('perlu_revisi', '-updatedAt')"
          :to="{ name: 'kebutuhan', query: { status: 'perlu_revisi' } }"
          loading-message="Memuat pengajuan yang perlu direvisi…"
          empty-message="Tidak ada pengajuan yang perlu direvisi."
          @loaded="onLoaded('Pengajuan perlu revisi', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.nomor }}, {{ item.jumlah }} peserta</span>
              <span class="line-clamp-2 text-sm text-teks-lembut">Catatan HRD: {{ item.reviewNote }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Draft belum diajukan"
          tone="netral"
          :icon="ListChecked"
          :load="requestsWith('draft', '-updatedAt')"
          :to="{ name: 'kebutuhan', query: { status: 'draft' } }"
          loading-message="Memuat draft pengajuan…"
          empty-message="Tidak ada draft. Pengajuan baru dibuat dari menu Kebutuhan PKL."
          @loaded="onLoaded('Draft belum diajukan', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ requestTitle(item) }}, {{ item.jumlah }} peserta</span>
              <span class="text-sm tabular-nums text-teks-lembut">Diubah {{ formatDate(item.updatedAt) }}</span>
            </RouterLink>
          </template>
        </QueueCard>
      </template>
    </div>
  </div>
</template>
