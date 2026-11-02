<script setup>
import { listApplicants } from '../api/applicants';
import { dashboardSummary } from '../api/dashboard';
import { listApplications } from '../api/applications';
import { listExtensions } from '../api/extensions';
import { listOutbox } from '../api/notifications';
import { listParticipants } from '../api/participants';
import { listQuotas } from '../api/public';
import { listRequests } from '../api/requests';
import { expiringMou } from '../api/schools';
import { listPendingSchoolAccounts } from '../api/users';
import { computed, onMounted, reactive, ref } from 'vue';
import StatusChip from '../components/StatusChip.vue';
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
const loadPendingAccounts = async () => {
  const items = await listPendingSchoolAccounts();
  return { items: items.slice(0, 5), total: items.length };
};
const loadApplications = async () => {
  const { items, meta } = await listApplications({ limit: 5, sort: '-submittedAt' });
  return { items, total: meta.total };
};
const requestTitle = (r) => [r.division.name, r.workshop?.name].filter(Boolean).join(', ');
const loadQuotas = async () => {
  const { items, meta } = await listQuotas({ limit: 5 });
  return { items, total: meta.total };
};
// Ringkasan status siswa dalam satu pengajuan, mis. 2 Diterima dan 1 Interview.
function statusCounts(students) {
  const counts = new Map();
  for (const s of students) counts.set(s.status, (counts.get(s.status) ?? 0) + 1);
  return [...counts.entries()];
}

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

// Kalimat pembuka menjumlahkan isi antrean setelah semuanya selesai dimuat.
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

    <div class="grid items-start gap-4 lg:gap-6 xl:grid-cols-2">
      <template v-if="isStaff">
        <QueueCard
          title="Perpanjangan menunggu persetujuan HRD"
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
          title="Akun sekolah menunggu persetujuan"
          :load="loadPendingAccounts"
          :to="{ name: 'akun-sekolah' }"
          link-label="Buka di Akun sekolah"
          loading-message="Memuat akun sekolah yang menunggu persetujuan…"
          empty-message="Tidak ada akun sekolah yang menunggu persetujuan."
          @loaded="onLoaded('Akun sekolah menunggu persetujuan', $event)"
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'akun-sekolah' }"
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
            >
              <span class="text-sm font-medium text-primer">{{ item.school?.name }}</span>
              <span class="break-all text-sm text-teks-lembut">{{ item.name }}, {{ item.email }}</span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="MOU berakhir dalam 90 hari"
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
          title="Notifikasi gagal"
          :load="loadFailed"
          :to="{ name: 'notifikasi', query: { status: 'failed' } }"
          link-label="Buka di Notifikasi"
          loading-message="Memuat notifikasi gagal…"
          empty-message="Tidak ada notifikasi gagal. Email yang sudah masuk antrean terkirim atau masih menunggu giliran."
          @loaded="onLoaded('Notifikasi gagal', $event)"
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

      <template v-else>
        <QueueCard
          title="Pengajuan PKL terbaru"
          :load="loadApplications"
          :to="{ name: 'pendaftaran' }"
          loading-message="Memuat pengajuan sekolah Anda…"
          empty-message="Belum ada pengajuan. Daftarkan siswa dari menu Pendaftaran PKL."
        >
          <template #item="{ item }">
            <RouterLink
              :to="{ name: 'pendaftaran-detail', params: { id: item.id } }"
              class="flex flex-col gap-2 px-4 py-3 hover:bg-permukaan-2 md:px-6"
            >
              <span class="flex flex-wrap items-baseline justify-between gap-x-3">
                <span class="font-mono text-sm text-primer">{{ item.noRegistrasi }}</span>
                <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(item.submittedAt) }}</span>
              </span>
              <span class="text-sm text-teks">{{ requestTitle(item.request) }}, {{ item.students.length }} siswa</span>
              <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span
                  v-for="[status, count] in statusCounts(item.students)"
                  :key="status"
                  class="inline-flex items-center gap-1 text-sm tabular-nums text-teks"
                >
                  {{ count }}
                  <StatusChip :value="status" />
                </span>
              </span>
            </RouterLink>
          </template>
        </QueueCard>

        <QueueCard
          title="Kuota yang sedang dibuka"
          :load="loadQuotas"
          :to="{ name: 'kuota' }"
          link-label="Buka portal kuota"
          loading-message="Memuat kuota yang dibuka…"
          empty-message="Belum ada kuota yang dibuka. Kuota baru tampil di sini begitu HRD membukanya."
        >
          <template #item="{ item }">
            <div class="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
              <span class="min-w-0">
                <span class="block text-sm font-medium text-teks">{{ requestTitle(item) }}</span>
                <span class="block text-sm text-teks-lembut">{{ item.majors.map((m) => m.name).join(', ') }}</span>
                <span class="block text-sm tabular-nums text-teks-lembut">Sisa {{ item.sisa }} dari {{ item.jumlah }}, daftar sampai {{ formatDate(item.batasPendaftaran) }}</span>
              </span>
              <RouterLink
                :to="{ name: 'pendaftaran', query: { baru: '1', kuota: item.id } }"
                class="inline-flex h-11 shrink-0 items-center text-sm font-medium text-primer underline-offset-2 hover:underline"
              >
                Daftarkan siswa
              </RouterLink>
            </div>
          </template>
        </QueueCard>
      </template>
    </div>
  </div>
</template>
