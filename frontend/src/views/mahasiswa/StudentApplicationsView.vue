<script setup>
import { onMounted, ref } from 'vue';
import Download from '@carbon/icons/es/download/16';
import { downloadMyCertificate, listMyApplications } from '../../api/students';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import PageIntro from '../../components/PageIntro.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate, formatDateTime, formatPeriod } from '../../lib/format';
import { internshipTypeLabels, statusLabel } from '../../lib/status';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Lamaran mahasiswa yang melamar sendiri (2026-11-11), terbaru dulu. Sebelum diterima statusnya status seleksi; setelah
// diterima statusnya status peserta. Jadwal interview, alasan penolakan, catatan MOU kampus, dan sertifikat tampil di
// kartunya masing-masing. Selama magangnya berjalan, tombol dan menu Cari lowongan disembunyikan (2026-11-11).
const RUNNING = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'];
const isRunning = (item) => RUNNING.includes(item.peserta?.status);
const isPending = (item) => ['pengajuan_masuk', 'interview'].includes(item.status);
const auth = useAuthStore();
const toast = useToastStore();
const page = ref({ state: 'loading', items: [] });
async function load() {
  page.value = { state: 'loading', items: [] };
  try {
    page.value = { state: 'ready', items: await listMyApplications() };
  } catch {
    page.value = { state: 'error', items: [] };
    return;
  }
  // Lamaran bisa diterima, ditolak, atau magang selesai saat mahasiswa sedang masuk; profil dimuat ulang supaya menu dan
  // kunci lowongan ikut berubah.
  const items = page.value.items;
  // Peserta yang baru dikembalikan juga memuat ulang profil, supaya kunci lamaran (pklDikembalikan) ikut terbaca.
  const returned = items.some((item) => item.peserta?.status === 'dikembalikan') && !auth.user?.pklDikembalikan;
  if (returned || items.some(isRunning) !== Boolean(auth.user?.pklBerjalan) || items.some(isPending) !== Boolean(auth.user?.lamaranAktif)) {
    auth.reloadProfile().catch(() => {});
  }
}
onMounted(load);

// Jejak tahap gabungan seleksi dan peserta supaya mahasiswa melihat posisinya dalam satu alur (2026-11-11). Menunggu Data
// digabung ke Diterima karena keduanya terjadi bersamaan saat HRD menerima; langkah yang perlu dilakukan ada di kalimatnya.
const STEPS = ['pengajuan_masuk', 'interview', 'diterima', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai'].map((key) => ({ key, label: statusLabel(key) }));
function trail(item) {
  if (item.status === 'ditolak') return { current: 'pengajuan_masuk', stopped: { label: 'Tidak diterima', reason: item.alasanDitolak } };
  const peserta = item.peserta?.status;
  if (['mengundurkan_diri', 'dikembalikan'].includes(peserta)) return { current: 'diterima', stopped: { label: statusLabel(peserta), reason: null } };
  if (!peserta) return { current: item.status, stopped: null };
  return { current: peserta === 'menunggu_data' ? 'diterima' : peserta, stopped: null };
}
// Siswa SMK/SMA yang mendaftar sendiri (2026-11-17) memakai istilah PKL dan sekolah; mahasiswa magang dan kampus.
const isSiswa = (item) => item.kategori === 'siswa';
const program = (item) => (isSiswa(item) ? 'PKL' : 'magang');
const instansi = (item) => (isSiswa(item) ? 'sekolah' : 'kampus');
function nextStep(item) {
  if (item.status === 'ditolak') return `${isSiswa(item) ? 'Pendaftaran' : 'Lamaran'} tidak dilanjutkan. Anda bisa mendaftar ke program PKL lain yang dibuka.`;
  const peserta = item.peserta;
  if (!peserta) {
    return item.status === 'interview'
      ? 'Anda dijadwalkan interview. Hasilnya dikirim ke email Anda setelah interview.'
      : `${isSiswa(item) ? 'Pendaftaran' : 'Lamaran'} Anda sedang diperiksa HRD. Jika lolos pemeriksaan awal, undangan interview dikirim ke email Anda.`;
  }
  return {
    menunggu_data: 'Selamat, Anda diterima. Lengkapi data diri dan dokumen lewat tautan yang dikirim ke email Anda.',
    data_lengkap: 'Data Anda sudah lengkap. Tunggu undangan pembekalan dari HRD lewat email.',
    siap_mulai: `Anda siap mulai ${program(item)} pada ${formatDate(peserta.tanggalMasuk)}.`,
    aktif: `${isSiswa(item) ? 'PKL' : 'Magang'} Anda sedang berjalan sampai ${formatDate(peserta.tanggalSelesai)}.`,
    selesai: `${isSiswa(item) ? 'PKL' : 'Magang'} selesai. ${item.sertifikatTersedia ? 'Sertifikat sudah bisa diunduh.' : 'Sertifikat bisa diunduh di sini setelah diterbitkan HRD.'}`,
  }[peserta.status] ?? '';
}

const place = (item) => [item.penempatan.division, item.penempatan.workshop].filter(Boolean).join(', ');
const downloading = ref(null);
const downloadError = ref('');
async function download(item) {
  downloading.value = item.id;
  downloadError.value = '';
  try {
    await downloadMyCertificate(item.id, item.noRegistrasiPeserta);
    toast.success('Sertifikat diunduh.');
  } catch (error) {
    downloadError.value = error.message || 'Sertifikat tidak dapat diunduh. Coba lagi.';
  } finally {
    downloading.value = null;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro description="Status lamaran diperbarui di sini dan dikirim ke email Anda.">
      <!-- Slot bersyarat, supaya PageIntro tidak menyisakan baris aksi kosong selama magang berjalan. -->
      <template
        v-if="!auth.user?.pklBerjalan && !auth.user?.lamaranAktif && !auth.user?.pklDikembalikan"
        #default
      >
        <RouterLink
          :to="{ name: 'lowongan-siswa' }"
          :class="buttonClasses('primary')"
        >
          Cari program PKL
        </RouterLink>
      </template>
    </PageIntro>
    <InlineAlert
      v-if="auth.user?.pklDikembalikan"
      tone="info"
      title="Tidak bisa melamar lagi"
    >
      Magang Anda sebelumnya diakhiri dengan status Dikembalikan, jadi Anda tidak bisa melamar program PKL lagi. Riwayat lamaran tetap bisa dilihat di sini. Hubungi HRD bila ada pertanyaan.
    </InlineAlert>
    <InlineAlert
      v-if="downloadError"
      tone="bahaya"
    >
      {{ downloadError }}
    </InlineAlert>

    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat lamaran…"
    />
    <section
      v-else-if="page.state === 'error' || !page.items.length"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        :kind="page.state === 'error' ? 'error' : 'empty'"
        :message="page.state === 'error' ? 'Lamaran tidak dapat dimuat. Periksa koneksi lalu coba lagi.' : (auth.user?.kategoriPelamar === 'siswa' ? 'Belum ada pendaftaran. Pilih program PKL yang terbuka untuk siswa SMK/SMA lalu tekan Daftar PKL.' : 'Belum ada lamaran. Pilih program PKL yang terbuka untuk mahasiswa lalu tekan Lamar magang.')"
      >
        <BaseButton
          v-if="page.state === 'error'"
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
        <RouterLink
          v-else
          :to="{ name: 'lowongan-siswa' }"
          :class="buttonClasses('primary')"
        >
          Cari program PKL
        </RouterLink>
      </StateMessage>
    </section>

    <ul
      v-else
      class="flex flex-col gap-4"
      aria-label="Lamaran saya"
    >
      <li
        v-for="item in page.items"
        :key="item.id"
        class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-5 md:p-6"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex min-w-0 flex-col gap-1">
            <p class="text-sm text-teks-lembut">
              {{ item.perusahaan }}
            </p>
            <h2 class="text-lg font-semibold">
              {{ place(item) }}
            </h2>
            <DocNumber :value="item.noRegistrasi" />
          </div>
          <StatusChip :value="item.peserta?.status ?? item.status" />
        </div>

        <div class="flex flex-col gap-3 border-y border-garis py-4">
          <StageTrail
            :steps="STEPS"
            :current="trail(item).current"
            :stopped="trail(item).stopped"
            label="Tahap lamaran"
          />
          <p
            v-if="nextStep(item)"
            class="max-w-prose text-base text-teks"
          >
            {{ nextStep(item) }}
          </p>
        </div>

        <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[11rem_1fr]">
          <template v-if="!isSiswa(item)">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Jenis magang
            </dt>
            <dd>{{ internshipTypeLabels[item.jenisMagang] ?? '–' }}</dd>
          </template>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            {{ item.peserta || isSiswa(item) ? `Periode ${program(item)}` : 'Periode yang diminta' }}
          </dt>
          <dd class="tabular-nums">
            {{ item.peserta ? formatPeriod(item.peserta.tanggalMasuk, item.peserta.tanggalSelesai) : formatPeriod(item.periodeDiinginkan?.mulai, item.periodeDiinginkan?.selesai) || '–' }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Dikirim
          </dt>
          <dd class="tabular-nums">
            {{ formatDate(item.submittedAt) }}
          </dd>
          <template v-if="item.peserta">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Kode peserta
            </dt>
            <dd class="font-mono">
              {{ item.peserta.kodePeserta }}
            </dd>
          </template>
        </dl>

        <InlineAlert
          v-if="item.interview"
          tone="info"
          title="Jadwal interview"
        >
          <p class="tabular-nums">
            {{ formatDateTime(item.interview.scheduledAt) }}
          </p>
          <a
            :href="item.interview.zoomUrl"
            target="_blank"
            rel="noopener"
            class="font-medium text-tautan underline underline-offset-2"
          >Buka tautan interview</a>
        </InlineAlert>
        <InlineAlert
          v-else-if="!item.mouKampusAktif && item.status !== 'ditolak' && (!item.peserta || isRunning(item))"
          tone="warn"
        >
          <template v-if="item.peserta">
            {{ item.kampus }} belum punya MOU aktif dengan {{ item.perusahaan }}. MOU wajib dilengkapi selama Anda {{ program(item) }}. HRD menghubungi {{ instansi(item) }} Anda; sampaikan juga ke bagian kerja sama {{ instansi(item) }}.
          </template>
          <template v-else>
            {{ item.kampus }} belum punya MOU aktif dengan {{ item.perusahaan }}. {{ isSiswa(item) ? 'Pendaftaran' : 'Lamaran' }} tetap diproses dan Anda bisa diterima, tetapi MOU wajib dilengkapi setelah Anda bergabung. HRD menghubungi {{ instansi(item) }} Anda; sampaikan juga ke bagian kerja sama {{ instansi(item) }}.
          </template>
        </InlineAlert>

        <div
          v-if="item.sertifikatTersedia"
          class="border-t border-garis pt-4"
        >
          <BaseButton
            variant="secondary"
            :loading="downloading === item.id"
            loading-text="Menyiapkan…"
            @click="download(item)"
          >
            <AppIcon :icon="Download" />
            Unduh sertifikat
          </BaseButton>
        </div>
      </li>
    </ul>
  </div>
</template>
