<script setup>
import { listApplicants } from '../api/applicants';
import { dashboardSummary } from '../api/dashboard';
import { listExtensions } from '../api/extensions';
import { listOutbox } from '../api/notifications';
import { listParticipants, participantStages } from '../api/participants';
import { listRequests } from '../api/requests';
import { expiringMou, pendingMou } from '../api/schools';
import { listEvaluations } from '../api/evaluations';
import { apiList } from '../api/client';
import { listPlacementChanges } from '../api/placement-changes';
import { listThreads } from '../api/messages';
import { listNurturings } from '../api/nurturings';
import Chat from '@carbon/icons/es/chat/20';
import ArrowsHorizontal from '@carbon/icons/es/arrows--horizontal/20';
import CalendarHeatMap from '@carbon/icons/es/calendar--heat-map/20';
import CheckmarkFilled from '@carbon/icons/es/checkmark--filled/20';
import AppIcon from '../components/AppIcon';
import StateMessage from '../components/StateMessage.vue';
import { computed, onMounted, reactive, ref } from 'vue';
import Calendar from '@carbon/icons/es/calendar/20';
import Certificate from '@carbon/icons/es/certificate/20';
import Education from '@carbon/icons/es/education/20';
import Events from '@carbon/icons/es/events/20';
import Identification from '@carbon/icons/es/identification/20';
import ListChecked from '@carbon/icons/es/list--checked/20';
import Email from '@carbon/icons/es/email/20';
import Report from '@carbon/icons/es/report/20';
import TaskApproved from '@carbon/icons/es/task--approved/20';
import UserFeedback from '@carbon/icons/es/user--feedback/20';
import QueueCard from '../components/QueueCard.vue';
import { messagePreview } from '../lib/chat-files';
import { formatDate, formatDateLong, formatDateTime, formatNumber } from '../lib/format';
import { nurturingCategoryLabels } from '../lib/status';
import { today } from '../lib/today';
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
const evaluationsWith = (status) => async () => {
  const { items, meta } = await listEvaluations({ status, limit: 5, sort: 'tanggalSelesai' });
  return { items, total: meta.total };
};
const loadWaitingChanges = async () => {
  const { items, meta } = await listPlacementChanges({ menunggu: 'true', limit: 5, sort: 'createdAt' });
  return { items, total: meta.total };
};
const changeLabel = (c) => `${c.jenis === 'rolling' ? 'Rolling' : 'Perbantuan'}: ${c.participant.nama}`;
const loadPendingValidations = async () => {
  const { items, meta } = await apiList('/attendance/pending-validations');
  return { items, total: meta.total };
};
const loadPendingMou = async () => {
  const { items, meta } = await pendingMou({ limit: 5 });
  return { items, total: meta.total };
};
const loadWaitingMessages = async () => {
  const { items, meta } = await listThreads({ status: 'menunggu_hrd', limit: 5, sort: 'lastMessageAt' });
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
// Laporan nurturing dari Divisi yang belum dijadwalkan HRD, yang terlama di atas.
const loadNurturingReports = async () => {
  const { items, meta } = await listNurturings({ status: 'dilaporkan', limit: 5, sort: 'createdAt' });
  return { items, total: meta.total };
};
const loadEndingSoon = async () => {
  const { items, meta } = await listParticipants({ selesaiDalam: 14, limit: 5, sort: 'tanggalMasuk' });
  return { items, total: meta.total };
};
const requestTitle = (r) => [r.division.name, r.workshop?.name].filter(Boolean).join(', ');

// Contoh ENERGY 2: pita ringkasan berlatar nav. HRD/admin memakai /dashboard/summary. Divisi memakai hitungan dari daftarnya
// sendiri, jadi pembatasan datanya sama dan angkanya selalu cocok dengan daftar yang dituju. Setiap angka menaut ke daftarnya.
const overview = ref({ state: 'loading', data: null });
const loadDivisionOverview = async () => {
  const [stages, requests] = await Promise.all([participantStages(), listRequests({ limit: 1 })]);
  return { tanggal: today(), stages, requests: requests.meta.statusCounts };
};
onMounted(async () => {
  if (!isStaff && !isDivisi) return;
  try {
    overview.value = { state: 'ready', data: await (isStaff ? dashboardSummary() : loadDivisionOverview()) };
  } catch {
    overview.value = { state: 'error', data: null };
  }
});
const countOf = (rows, status) => rows.find((r) => r.status === status)?.total ?? 0;
const metrics = computed(() => {
  const d = overview.value.data;
  if (!d) return [];
  if (isDivisi) {
    const { segera_selesai: segera, berjalan, akan_masuk: akanMasuk } = d.stages;
    const { dibuka = 0, diajukan = 0, disetujui = 0 } = d.requests;
    return [
      { label: 'Sedang PKL', value: segera + berjalan, hint: `${segera} selesai dalam 30 hari`, to: { name: 'peserta-divisi' } },
      { label: 'Akan masuk', value: akanMasuk, hint: 'Persiapannya diurus HRD', to: { name: 'peserta-divisi', query: { tahap: 'akan_masuk' } } },
      { label: 'Kebutuhan berjalan', value: dibuka + diajukan + disetujui, hint: `${dibuka} dibuka, ${diajukan + disetujui} diproses HRD`, to: { name: 'kebutuhan' } },
    ];
  }
  const masuk = countOf(d.pelamar, 'pengajuan_masuk');
  const interview = countOf(d.pelamar, 'interview');
  return [
    { label: 'Kursi tersisa', value: d.kuota.sisa, hint: `di ${d.kuota.pengajuan} kuota yang dibuka`, to: { name: 'kebutuhan', query: { status: 'dibuka' } } },
    { label: 'Pelamar perlu diproses', value: masuk + interview, hint: `${masuk} pengajuan masuk, ${interview} interview`, to: { name: 'seleksi', query: { status: 'pengajuan_masuk' } } },
    { label: 'Peserta aktif', value: countOf(d.peserta, 'aktif'), hint: `${d.akanSelesai.total} selesai dalam ${d.akanSelesai.hari} hari`, to: { name: 'peserta', query: { status: 'aktif' } } },
    { label: 'Dokumen menunggu verifikasi', value: d.dokumen.menungguVerifikasi, hint: `${d.dokumen.ditolak} ditolak, menunggu unggah ulang`, to: { name: 'peserta', query: { dokumen: 'menunggu' } } },
  ];
});

// Beranda hanya berisi antrean yang ada isinya (antrean kosong tidak dirender). Daftar baru ditampilkan setelah semua
// antrean selesai dimuat atau gagal, supaya kartu tidak muncul lalu hilang. Angka harus sama dengan jumlah QueueCard per
// peran di template; bila lebih, beranda tertahan di keadaan memuat.
const queueCount = isStaff ? 15 : isDivisi ? 7 : 0;
const totals = reactive({});
const failed = reactive({});
const onLoaded = (key, total) => { totals[key] = total; };
const onFailed = (key) => { failed[key] = true; };
const allDone = computed(() => Object.keys(totals).length + Object.keys(failed).length >= queueCount);
const nothingWaiting = computed(() => allDone.value && !Object.keys(failed).length && Object.values(totals).every((n) => !n));
const summary = computed(() => {
  const values = Object.values(totals);
  if (!queueCount || !allDone.value) return '';
  const waiting = values.reduce((sum, n) => sum + n, 0);
  // Bila tidak ada yang menunggu, kartu "Semua beres" yang menjelaskannya; kalimatnya tidak diulang.
  if (!waiting) return '';
  return `Ada ${formatNumber(waiting)} hal yang perlu Anda tangani di ${values.filter(Boolean).length} antrean di bawah.`;
});
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <section
      v-if="isStaff || isDivisi"
      class="on-nav rounded-lg bg-nav p-5 text-nav-teks max-md:p-4 md:p-7"
      aria-labelledby="judul-ringkasan"
    >
      <div class="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p
            v-if="overview.data"
            class="text-sm text-nav-lembut"
          >
            {{ formatDateLong(overview.data.tanggal) }}{{ auth.user.division ? `, Divisi ${auth.user.division.name}` : '' }}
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
          {{ allDone ? summary : 'Memuat antrean…' }}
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
        class="mt-6 grid gap-3 max-md:mt-4 max-md:gap-2"
        :class="isDivisi ? 'sm:grid-cols-3' : 'grid-cols-2 xl:grid-cols-4'"
      >
        <li
          v-for="m in metrics"
          :key="m.label"
        >
          <RouterLink
            :to="m.to"
            class="flex h-full flex-col gap-1 rounded-md bg-nav-panel p-3 transition-colors md:p-4 duration-150 hover:ring-1 hover:ring-nav-lembut"
            :class="isDivisi ? 'max-sm:min-h-11 max-sm:flex-row max-sm:items-center max-sm:justify-between max-sm:py-1.5' : ''"
          >
            <span class="text-sm text-nav-lembut">{{ m.label }}</span>
            <span class="text-2xl font-semibold tabular-nums text-white md:text-3xl">{{ formatNumber(m.value) }}</span>
            <!-- Keterangan rinci disimpan di layar lebar; di HP layar pertama diprioritaskan untuk antrean. -->
            <span class="text-sm text-nav-lembut max-md:hidden">{{ m.hint }}</span>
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

    <StateMessage
      v-if="queueCount && !allDone"
      kind="loading"
      message="Memuat antrean…"
    />
    <section
      v-if="nothingWaiting"
      class="flex items-start gap-4 rounded-lg border border-garis bg-sukses-latar px-5 py-5 md:px-6"
      aria-label="Antrean"
    >
      <span
        class="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-permukaan text-sukses"
        aria-hidden="true"
      >
        <AppIcon :icon="CheckmarkFilled" />
      </span>
      <div class="flex flex-col gap-1">
        <h2 class="text-lg font-semibold text-teks">
          Semua beres
        </h2>
        <p class="text-base text-teks-lembut">
          Tidak ada yang menunggu tindakan Anda. Antrean baru muncul di sini begitu ada yang perlu ditangani.
        </p>
      </div>
    </section>
    <!-- Hanya antrean yang ada isinya; kartu sebaris sama tinggi (grid meregangkan isinya). -->
    <div
      v-show="allDone"
      class="grid gap-4 lg:gap-6 xl:grid-cols-2"
    >
      <template v-if="isStaff">
        <QueueCard
          title="Perpanjangan menunggu persetujuan HRD"
          tone="warn"
          :icon="Calendar"
          :load="extensionsWith('disetujui_divisi')"
          :to="{ name: 'perpanjangan' }"
          link-label="Buka Perpanjangan"
          loading-message="Memuat pengajuan perpanjangan…"
          @loaded="onLoaded('Perpanjangan menunggu persetujuan HRD', $event)"
          @failed="onFailed('Perpanjangan menunggu persetujuan HRD')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'perpanjangan' }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.participant.nama }}, {{ item.participant.division.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Sampai {{ formatDate(item.tanggalSelesaiBaru) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Laporan nurturing menunggu dijadwalkan"
          tone="warn"
          :icon="UserFeedback"
          :load="loadNurturingReports"
          :to="{ name: 'nurturing', query: { status: 'dilaporkan' } }"
          link-label="Buka Nurturing"
          loading-message="Memuat laporan nurturing…"
          @loaded="onLoaded('Laporan nurturing menunggu dijadwalkan', $event)"
          @failed="onFailed('Laporan nurturing menunggu dijadwalkan')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'nurturing-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.participant.nama }}, {{ item.participant.division.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">{{ nurturingCategoryLabels[item.kategori] }}, dilaporkan {{ formatDate(item.createdAt) }}</span>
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
          @loaded="onLoaded('Pelamar baru belum diproses', $event)"
          @failed="onFailed('Pelamar baru belum diproses')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'seleksi-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.nama }}, {{ item.application.school.name }}</span>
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
          @loaded="onLoaded('Tahap interview', $event)"
          @failed="onFailed('Tahap interview')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'seleksi-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.nama }}, {{ item.application.school.name }}</span>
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
          link-label="Buka di PKL Berjalan"
          loading-message="Memuat dokumen yang menunggu verifikasi…"
          @loaded="onLoaded('Dokumen peserta menunggu verifikasi', $event)"
          @failed="onFailed('Dokumen peserta menunggu verifikasi')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.nama }}, {{ item.school.name }}</span>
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
          @loaded="onLoaded('Data lengkap, belum diundang pembekalan', $event)"
          @failed="onFailed('Data lengkap, belum diundang pembekalan')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.nama }}, {{ item.school.name }}</span>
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
          @loaded="onLoaded('Pengajuan kebutuhan menunggu review', $event)"
          @failed="onFailed('Pengajuan kebutuhan menunggu review')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ requestTitle(item) }}, {{ item.jumlah }} peserta</span>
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
          @loaded="onLoaded('Disetujui, kuota belum dibuka', $event)"
          @failed="onFailed('Disetujui, kuota belum dibuka')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ requestTitle(item) }}, {{ item.jumlah }} peserta</span>
              <span class="text-sm tabular-nums text-teks-lembut">Mulai {{ formatDate(item.periodeMulai) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Nilai akhir menunggu verifikasi"
          tone="warn"
          :icon="Certificate"
          :load="evaluationsWith('menunggu_verifikasi')"
          :to="{ name: 'penilaian', query: { status: 'menunggu_verifikasi' } }"
          link-label="Buka Penilaian"
          loading-message="Memuat nilai yang menunggu verifikasi…"
          @loaded="onLoaded('Nilai akhir menunggu verifikasi', $event)"
          @failed="onFailed('Nilai akhir menunggu verifikasi')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'penilaian-detail', params: { participantId: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.nama }}, {{ item.division.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Nilai {{ item.evaluation.nilaiAkhir }}, selesai {{ formatDate(item.tanggalSelesai) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Rolling dan perbantuan menunggu HRD"
          tone="warn"
          :icon="ArrowsHorizontal"
          :load="loadWaitingChanges"
          :to="{ name: 'rolling', query: { status: 'disetujui_divisi' } }"
          link-label="Buka Rolling dan perbantuan"
          loading-message="Memuat usulan rolling dan perbantuan…"
          @loaded="onLoaded('Rolling dan perbantuan menunggu HRD', $event)"
          @failed="onFailed('Rolling dan perbantuan menunggu HRD')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'rolling-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ changeLabel(item) }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">{{ item.fromDivision.name }} → {{ item.toDivision.name }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Rekap absensi belum divalidasi"
          tone="warn"
          :icon="CalendarHeatMap"
          :load="loadPendingValidations"
          :to="{ name: 'absensi' }"
          link-label="Buka Rekap absensi"
          loading-message="Memuat periode rekap absensi…"
          @loaded="onLoaded('Rekap absensi belum divalidasi', $event)"
          @failed="onFailed('Rekap absensi belum divalidasi')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'absensi', query: { periode: item.periode } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">Cut-off {{ formatDate(item.dari) }} sampai {{ formatDate(item.sampai) }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">{{ item.peserta }} peserta</span>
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
          @loaded="onLoaded('MOU dari instansi menunggu validasi', $event)"
          @failed="onFailed('MOU dari instansi menunggu validasi')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'sekolah-detail', params: { id: item.school.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Diunggah {{ formatDate(item.createdAt) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Pesan instansi menunggu balasan"
          tone="warn"
          :icon="Chat"
          :load="loadWaitingMessages"
          :to="{ name: 'pesan-instansi', query: { status: 'menunggu_hrd' } }"
          link-label="Buka Pesan instansi"
          loading-message="Memuat pesan instansi…"
          @loaded="onLoaded('Pesan instansi menunggu balasan', $event)"
          @failed="onFailed('Pesan instansi menunggu balasan')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'pesan-instansi-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:gap-4 md:px-6"
            >
              <span class="min-w-0 truncate text-sm"><span class="font-medium text-tautan">{{ item.school.name }}</span><span class="text-teks-lembut">: {{ item.pesanTerakhir ? messagePreview(item.pesanTerakhir) : '' }}</span></span>
              <span class="shrink-0 text-sm tabular-nums text-teks-lembut">{{ formatDateTime(item.lastMessageAt) }}</span>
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
          @loaded="onLoaded('MOU berakhir dalam 90 hari', $event)"
          @failed="onFailed('MOU berakhir dalam 90 hari')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'sekolah-detail', params: { id: item.school.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.school.name }}</span>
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
          @loaded="onLoaded('Pesan keluar gagal', $event)"
          @failed="onFailed('Pesan keluar gagal')"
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
          @loaded="onLoaded('Perpanjangan menunggu persetujuan Anda', $event)"
          @failed="onFailed('Perpanjangan menunggu persetujuan Anda')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'perpanjangan' }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.participant.nama }}, {{ item.participant.division.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Sampai {{ formatDate(item.tanggalSelesaiBaru) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Rolling dan perbantuan menunggu persetujuan Anda"
          tone="warn"
          :icon="ArrowsHorizontal"
          :load="loadWaitingChanges"
          :to="{ name: 'rolling', query: { status: 'diajukan' } }"
          link-label="Buka Rolling dan perbantuan"
          loading-message="Memuat usulan rolling dan perbantuan…"
          @loaded="onLoaded('Rolling dan perbantuan menunggu persetujuan Anda', $event)"
          @failed="onFailed('Rolling dan perbantuan menunggu persetujuan Anda')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'rolling-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ changeLabel(item) }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">{{ item.fromDivision.name }} → {{ item.toDivision.name }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Peserta selesai dalam 14 hari"
          tone="info"
          :icon="Report"
          :load="loadEndingSoon"
          :to="{ name: 'peserta-divisi' }"
          link-label="Buka Peserta divisi"
          loading-message="Memuat peserta yang akan selesai…"
          @loaded="onLoaded('Peserta selesai dalam 14 hari', $event)"
          @failed="onFailed('Peserta selesai dalam 14 hari')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'peserta-divisi-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.nama }}, {{ item.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Selesai {{ formatDate(item.tanggalSelesai) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Peserta menunggu nilai akhir"
          tone="warn"
          :icon="Certificate"
          :load="evaluationsWith('belum_dinilai')"
          :to="{ name: 'penilaian', query: { status: 'belum_dinilai' } }"
          link-label="Buka Penilaian"
          loading-message="Memuat peserta yang menunggu nilai…"
          @loaded="onLoaded('Peserta menunggu nilai akhir', $event)"
          @failed="onFailed('Peserta menunggu nilai akhir')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'penilaian-detail', params: { participantId: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.nama }}, {{ item.school.name }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">Selesai {{ formatDate(item.tanggalSelesai) }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Nilai perlu diperbaiki"
          tone="bahaya"
          :icon="Certificate"
          :load="evaluationsWith('perlu_perbaikan')"
          :to="{ name: 'penilaian', query: { status: 'perlu_perbaikan' } }"
          link-label="Buka Penilaian"
          loading-message="Memuat nilai yang perlu diperbaiki…"
          @loaded="onLoaded('Nilai perlu diperbaiki', $event)"
          @failed="onFailed('Nilai perlu diperbaiki')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'penilaian-detail', params: { participantId: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.nama }}</span>
              <span class="line-clamp-2 text-sm text-teks-lembut">Catatan HRD: {{ item.evaluation.reviewNote }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Pengajuan perlu revisi"
          tone="warn"
          :icon="ListChecked"
          :load="requestsWith('perlu_revisi', '-updatedAt')"
          :to="{ name: 'kebutuhan', query: { status: 'perlu_revisi' } }"
          loading-message="Memuat pengajuan yang perlu direvisi…"
          @loaded="onLoaded('Pengajuan perlu revisi', $event)"
          @failed="onFailed('Pengajuan perlu revisi')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ item.nomor }}, {{ item.jumlah }} peserta</span>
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
          @loaded="onLoaded('Draft belum diajukan', $event)"
          @failed="onFailed('Draft belum diajukan')"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: item.id } }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-tautan">{{ requestTitle(item) }}, {{ item.jumlah }} peserta</span>
              <span class="text-sm tabular-nums text-teks-lembut">Diubah {{ formatDate(item.updatedAt) }}</span>
            </RouterLink>
          </template>
        </QueueCard>
      </template>
    </div>
  </div>
</template>
