<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { statusByToken } from '../../api/public';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { formatDateTime, formatPeriod } from '../../lib/format';
import { applicantSteps } from '../../lib/status';

const route = useRoute();
const page = ref({ state: 'loading', data: null, message: '' });

onMounted(async () => {
  try {
    page.value = { state: 'ready', data: await statusByToken(String(route.params.token)), message: '' };
  } catch (error) {
    page.value = { state: 'error', data: null, message: error.status === 404 ? error.message : 'Status tidak dapat dimuat. Periksa koneksi lalu muat ulang halaman.' };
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
        <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[10rem_1fr]">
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
        Punya akun siswa E-PKL? Pengajuan ini juga tampil setelah masuk, bersama jadwal interview dan tautan Zoom.
        <RouterLink
          :to="{ name: 'masuk', query: { redirect: '/pengajuan-saya' } }"
          class="inline-flex min-h-11 items-center text-primer underline underline-offset-2"
        >
          Masuk ke E-PKL
        </RouterLink>
      </p>
    </div>
  </div>
</template>
