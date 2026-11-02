<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { myApplications, requestDataLink } from '../../api/my';
import BaseButton from '../../components/BaseButton.vue';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import PageIntro from '../../components/PageIntro.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate, formatDateLong, formatDateTime, formatPeriod, formatTime } from '../../lib/format';
import { applicantSteps, participantSteps, sourceLabels } from '../../lib/status';
import { useToastStore } from '../../stores/toast';

// Beranda akun siswa: semua pengajuan yang tertaut ke email akun ini (instruksi bagian 4), terbaru di atas.
const toast = useToastStore();
const page = ref({ state: 'loading', items: [] });

async function load() {
  page.value = { state: 'loading', items: [] };
  try {
    page.value = { state: 'ready', items: await myApplications() };
  } catch {
    page.value = { state: 'error', items: [] };
  }
}
onMounted(load);

const count = computed(() => page.value.items.length);
const place = (p) => [p.division, p.workshop].filter(Boolean).join(', ');

function selection(entry) {
  return entry.status === 'ditolak'
    ? { current: 'pengajuan_masuk', stopped: { label: 'Ditolak', reason: entry.alasanDitolak } }
    : { current: entry.status, stopped: null };
}
function participation(peserta) {
  const ended = { mengundurkan_diri: 'Mengundurkan Diri', dikembalikan: 'Dikembalikan' }[peserta.status];
  return ended ? { current: 'menunggu_data', stopped: { label: ended, reason: null } } : { current: peserta.status, stopped: null };
}

const selectionNext = {
  pengajuan_masuk: 'Pengajuan Anda sedang diperiksa HRD. Jika lolos pemeriksaan awal, jadwal interview tampil di sini dan dikirim ke email Anda.',
  interview: 'Anda dijadwalkan interview. Masuk ke Zoom beberapa menit sebelum jadwal.',
  diterima: 'Selamat, Anda diterima. Surat balasan dikirim ke email Anda.',
  ditolak: 'Pengajuan tidak dilanjutkan. Anda bisa mendaftar lagi pada lowongan lain yang dibuka.',
};
const participantNext = {
  menunggu_data: 'Lengkapi data diri dan unggah dokumen lewat form data diri. Tautan form dikirim ke email Anda.',
  data_lengkap: 'Data Anda sudah diverifikasi HRD. Informasi pembekalan dikirim ke email Anda sebelum tanggal masuk.',
  siap_mulai: 'Anda siap memulai PKL pada tanggal masuk.',
  aktif: 'PKL Anda sedang berjalan.',
  selesai: 'PKL Anda sudah selesai.',
  mengundurkan_diri: 'Keikutsertaan PKL Anda sudah berakhir. Hubungi HRD bila ada pertanyaan.',
  dikembalikan: 'Keikutsertaan PKL Anda sudah berakhir. Hubungi HRD bila ada pertanyaan.',
};

// Satu permintaan tautan per pengajuan pada satu waktu; galat ditampilkan di kartu pengajuan itu sendiri.
const sending = reactive({});
const linkErrors = reactive({});
async function sendLink(entry) {
  sending[entry.id] = true;
  linkErrors[entry.id] = '';
  try {
    const { email } = await requestDataLink(entry.id);
    toast.success(`Tautan form data diri dikirim ke ${email}.`);
  } catch (error) {
    linkErrors[entry.id] = error.message || 'Tautan tidak dapat dikirim. Coba lagi beberapa saat lagi.';
  } finally {
    sending[entry.id] = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro description="Pantau tahap seleksi, jadwal interview, dan status peserta untuk setiap pengajuan PKL dengan email akun ini.">
      <RouterLink
        :to="{ name: 'kuota' }"
        :class="buttonClasses('secondary')"
      >
        Lihat lowongan PKL
      </RouterLink>
    </PageIntro>

    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat pengajuan Anda…"
    />
    <div
      v-else-if="page.state === 'error'"
      class="flex flex-col items-start gap-3"
    >
      <InlineAlert
        tone="bahaya"
        title="Pengajuan tidak dapat dimuat"
      >
        Periksa koneksi lalu coba lagi.
      </InlineAlert>
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </div>
    <div
      v-else-if="!count"
      class="flex flex-col items-start gap-4 rounded-lg border border-garis bg-permukaan px-6 py-10 md:items-center md:text-center"
    >
      <p class="max-w-prose text-base text-teks-lembut">
        Belum ada pengajuan dengan email akun ini. Pengajuan yang didaftarkan sekolah atau lewat daftar mandiri dengan email yang sama akan tampil di sini.
      </p>
      <RouterLink
        :to="{ name: 'kuota' }"
        :class="buttonClasses('primary')"
      >
        Cari lowongan PKL
      </RouterLink>
    </div>

    <article
      v-for="entry in page.items"
      v-else
      :key="entry.id"
      class="flex flex-col rounded-lg border border-garis bg-permukaan"
      :aria-labelledby="`judul-pengajuan-${entry.id}`"
    >
      <header class="flex flex-col gap-2 p-4 md:p-6">
        <div class="flex flex-wrap items-center gap-3">
          <StatusChip :value="entry.status" />
          <DocNumber :value="entry.noRegistrasiPeserta" />
        </div>
        <h2
          :id="`judul-pengajuan-${entry.id}`"
          class="text-xl font-semibold"
        >
          {{ place(entry.penempatan) }}
        </h2>
        <p class="text-base text-teks-lembut">
          {{ entry.sekolah }}, {{ entry.jurusan }}. {{ sourceLabels[entry.jalur] }}.
        </p>
      </header>

      <section
        class="flex flex-col gap-4 border-t border-garis p-4 md:p-6"
        :aria-label="`Tahap seleksi ${entry.noRegistrasiPeserta}`"
      >
        <StageTrail
          :steps="applicantSteps"
          :current="selection(entry).current"
          :stopped="selection(entry).stopped"
          label="Tahap seleksi"
        />
        <p
          v-if="!entry.peserta"
          class="max-w-prose text-base text-teks"
        >
          {{ selectionNext[entry.status] }}
        </p>

        <div
          v-if="entry.interview && entry.interview.status === 'dijadwalkan'"
          class="flex flex-col gap-3 rounded-md border border-info bg-info-latar p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p class="text-sm text-teks-lembut">
              Jadwal interview
            </p>
            <p class="text-base font-semibold text-teks">
              {{ formatDateLong(entry.interview.scheduledAt) }}, {{ formatTime(entry.interview.scheduledAt) }}
            </p>
          </div>
          <a
            :href="entry.interview.zoomUrl"
            target="_blank"
            rel="noopener"
            :class="buttonClasses('primary')"
          >
            Buka tautan Zoom
          </a>
        </div>
        <p
          v-else-if="entry.interview"
          class="text-sm text-teks-lembut"
        >
          Interview {{ formatDateTime(entry.interview.scheduledAt) }}: <StatusChip :value="entry.interview.status" />
        </p>
      </section>

      <section
        v-if="entry.peserta"
        class="flex flex-col gap-4 border-t border-garis p-4 md:p-6"
        :aria-labelledby="`judul-peserta-${entry.id}`"
      >
        <div class="flex flex-wrap items-center gap-3">
          <h3
            :id="`judul-peserta-${entry.id}`"
            class="text-lg font-semibold"
          >
            Peserta PKL
          </h3>
          <DocNumber :value="entry.peserta.kodePeserta" />
        </div>
        <StageTrail
          :steps="participantSteps"
          :current="participation(entry.peserta).current"
          :stopped="participation(entry.peserta).stopped"
          label="Tahap peserta"
        />
        <p class="max-w-prose text-base text-teks">
          {{ participantNext[entry.peserta.status] }}
        </p>
        <div
          v-if="entry.peserta.status === 'menunggu_data'"
          class="flex flex-col items-start gap-2"
        >
          <BaseButton
            variant="secondary"
            :loading="sending[entry.id]"
            @click="sendLink(entry)"
          >
            Kirim ulang tautan form data diri
          </BaseButton>
          <p
            v-if="linkErrors[entry.id]"
            class="text-sm text-bahaya"
            role="alert"
          >
            {{ linkErrors[entry.id] }}
          </p>
        </div>
      </section>

      <dl class="grid gap-x-6 gap-y-2 border-t border-garis p-4 text-base sm:grid-cols-[10rem_1fr] md:p-6">
        <template v-if="entry.peserta">
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Penempatan PKL
          </dt>
          <dd class="text-teks">
            {{ place(entry.peserta.penempatan) }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Tanggal PKL
          </dt>
          <dd class="tabular-nums text-teks">
            {{ formatPeriod(entry.peserta.tanggalMasuk, entry.peserta.tanggalSelesai) }}
          </dd>
        </template>
        <template v-else>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Periode PKL
          </dt>
          <dd class="tabular-nums text-teks">
            {{ formatPeriod(entry.periodeMulai, entry.periodeSelesai) }}
          </dd>
        </template>
        <dt class="text-sm text-teks-lembut sm:pt-0.5">
          Diajukan
        </dt>
        <dd class="tabular-nums text-teks">
          {{ formatDate(entry.submittedAt) }}
        </dd>
        <dt class="text-sm text-teks-lembut sm:pt-0.5">
          Nomor pengajuan
        </dt>
        <dd class="font-mono text-sm text-teks">
          {{ entry.noRegistrasi }}
        </dd>
      </dl>
    </article>
  </div>
</template>
