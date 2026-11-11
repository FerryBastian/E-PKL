<script setup>
import { onMounted, ref } from 'vue';
import Download from '@carbon/icons/es/download/16';
import { downloadMyCertificate, listMyApplications } from '../../api/students';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate, formatDateTime, formatPeriod } from '../../lib/format';
import { internshipTypeLabels } from '../../lib/status';

// Lamaran mahasiswa yang melamar sendiri (2026-11-11), terbaru dulu. Sebelum diterima statusnya status seleksi; setelah
// diterima statusnya status peserta. Jadwal interview, alasan penolakan, catatan MOU kampus, dan sertifikat tampil di
// kartunya masing-masing.
const page = ref({ state: 'loading', items: [] });
async function load() {
  page.value = { state: 'loading', items: [] };
  try {
    page.value = { state: 'ready', items: await listMyApplications() };
  } catch {
    page.value = { state: 'error', items: [] };
  }
}
onMounted(load);

const place = (item) => [item.penempatan.division, item.penempatan.workshop].filter(Boolean).join(', ');
const downloading = ref(null);
const downloadError = ref('');
async function download(item) {
  downloading.value = item.id;
  downloadError.value = '';
  try {
    await downloadMyCertificate(item.id, item.noRegistrasiPeserta);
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
      <RouterLink
        :to="{ name: 'lowongan-siswa' }"
        :class="buttonClasses('primary')"
      >
        Cari lowongan
      </RouterLink>
    </PageIntro>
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
        :message="page.state === 'error' ? 'Lamaran tidak dapat dimuat. Periksa koneksi lalu coba lagi.' : 'Belum ada lamaran. Pilih lowongan yang terbuka untuk mahasiswa lalu tekan Lamar magang.'"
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
          Cari lowongan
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

        <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[11rem_1fr]">
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Jenis magang
          </dt>
          <dd>{{ internshipTypeLabels[item.jenisMagang] ?? '–' }}</dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            {{ item.peserta ? 'Periode magang' : 'Periode yang diminta' }}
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
          v-else-if="item.status === 'ditolak'"
          tone="bahaya"
          title="Lamaran tidak diterima"
        >
          {{ item.alasanDitolak }}
        </InlineAlert>
        <InlineAlert
          v-else-if="item.status !== 'diterima' && !item.mouKampusAktif"
          tone="warn"
        >
          {{ item.kampus }} belum punya MOU aktif dengan {{ item.perusahaan }}. HRD menghubungi kampus Anda untuk MOU; lamaran tetap diproses, tetapi baru bisa diterima setelah MOU aktif.
        </InlineAlert>
        <p
          v-if="item.peserta?.status === 'menunggu_data'"
          class="text-base text-teks"
        >
          Lengkapi data diri lewat tautan yang dikirim ke email Anda.
        </p>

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
