<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { getCertificate, statusByToken } from '../../api/public';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { formatDateTime, formatPeriod } from '../../lib/format';
import { applicantSteps } from '../../lib/status';
import { useCompanyStore } from '../../stores/company';
import { useFilePreviewStore } from '../../stores/file-preview';

const route = useRoute();
const company = useCompanyStore();
const page = ref({ state: 'loading', data: null, message: '' });
const files = useFilePreviewStore();
const openCertificate = () => files.open({
  key: 'sertifikat',
  name: `Sertifikat PKL ${page.value.data.sertifikat.nomor.replaceAll('/', '-')}.pdf`,
  load: () => getCertificate(String(route.params.token)),
});

onMounted(async () => {
  try {
    page.value = { state: 'ready', data: await statusByToken(String(route.params.token)), message: '' };
    // Identitas di kepala halaman mengikuti perusahaan pemilik pengajuan (docs/multi-perusahaan.md); temanya tetap bawaan.
    company.use(page.value.data.company?.kode ?? null);
  } catch (error) {
    // 400: tautan terpotong atau salah salin (formatnya tidak sah), bukan masalah koneksi (audit 2026-11-19).
    const message = {
      404: error.message,
      400: 'Tautan ini tidak lengkap. Buka lagi tautan dari email Anda, atau salin seluruh alamatnya sampai akhir.',
    }[error.status] ?? 'Status tidak dapat dimuat. Periksa koneksi lalu muat ulang halaman.';
    page.value = { state: 'error', data: null, message };
  }
});

const status = computed(() => page.value.data);
const trail = computed(() => (status.value.status === 'ditolak'
  ? { current: 'pengajuan_masuk', stopped: { label: 'Ditolak', reason: status.value.alasanDitolak } }
  : { current: status.value.status, stopped: null }));
const nextStep = {
  pengajuan_masuk: 'Pengajuan Anda sedang diperiksa HRD. Jika lolos pemeriksaan awal, undangan interview dikirim ke email Anda.',
  interview: 'Anda dijadwalkan interview. Detail jadwal dan tautan Zoom ada di email undangan.',
  diterima: 'Selamat, Anda diterima. Surat balasan dan tautan untuk melengkapi data diri dikirim ke email Anda.',
  ditolak: 'Pengajuan tidak dilanjutkan. Anda bisa mendaftar lagi pada kuota lain yang dibuka.',
};
</script>

<template>
  <div class="max-w-xl">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat status pengajuan…"
    />
    <InlineAlert
      v-else-if="page.state === 'error'"
      tone="bahaya"
      title="Status tidak dapat ditampilkan"
    >
      {{ page.message }}
    </InlineAlert>

    <div
      v-else
      class="flex flex-col gap-4"
    >
      <section class="flex flex-col gap-2 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
        <div class="flex flex-wrap items-center gap-3">
          <StatusChip :value="status.status" />
          <DocNumber :value="status.noRegistrasiPeserta" />
        </div>
        <h2 class="text-xl font-semibold">
          {{ status.nama }}
        </h2>
        <p class="text-base text-teks-lembut">
          {{ status.sekolah }}, {{ status.jurusan }}
        </p>
      </section>

      <!-- Sertifikat PKL setelah nilai diverifikasi HRD (workflow bagian 11 dan C). -->
      <section
        v-if="status.sertifikat"
        class="flex flex-col gap-3 rounded-lg border border-garis bg-sukses-latar p-4 md:p-6"
        aria-labelledby="judul-sertifikat"
      >
        <h2
          id="judul-sertifikat"
          class="text-lg font-semibold text-teks"
        >
          Sertifikat PKL siap diunduh
        </h2>
        <p class="text-base text-teks">
          Nomor <span class="font-mono">{{ status.sertifikat.nomor }}</span>. Simpan berkasnya; tautan ini juga bisa dibuka lagi kapan saja selama masih berlaku.
        </p>
        <button
          type="button"
          class="inline-flex h-11 items-center justify-center self-start rounded-full bg-primer px-4 text-sm font-semibold text-di-primer hover:bg-primer-hover"
          @click="openCertificate"
        >
          Lihat sertifikat (PDF)
        </button>
      </section>

      <section class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
        <h2 class="sr-only">
          Tahap seleksi
        </h2>
        <StageTrail
          :steps="applicantSteps"
          :current="trail.current"
          :stopped="trail.stopped"
          label="Tahap seleksi"
        />
        <p class="max-w-prose border-t border-garis pt-4 text-base text-teks">
          {{ nextStep[status.status] }}
        </p>
      </section>

      <section class="rounded-lg border border-garis bg-permukaan p-4 md:p-6">
        <dl class="grid gap-x-6 gap-y-2 text-base max-sm:grid-cols-[6.5rem_minmax(0,1fr)] max-sm:gap-x-3 sm:grid-cols-[10rem_1fr]">
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Penempatan
          </dt>
          <dd class="text-teks">
            {{ status.penempatan.division }}{{ status.penempatan.workshop ? `, ${status.penempatan.workshop}` : '' }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Periode PKL
          </dt>
          <dd class="tabular-nums text-teks">
            {{ formatPeriod(status.periodeMulai, status.periodeSelesai) }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Diajukan
          </dt>
          <dd class="tabular-nums text-teks">
            {{ formatDateTime(status.submittedAt) }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Nomor pengajuan
          </dt>
          <dd class="font-mono text-sm text-teks">
            {{ status.noRegistrasi }}
          </dd>
        </dl>
      </section>

      <p class="text-base text-teks-lembut">
        Simpan email ini. Jadwal interview dan hasil seleksi dikirim ke email yang sama, dan sekolah atau kampus Anda juga memantau pengajuan ini.
      </p>
    </div>
  </div>
</template>
