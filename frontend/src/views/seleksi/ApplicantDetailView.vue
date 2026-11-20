<script setup>
import { sentOrHeld } from '../../lib/delivery';
import { computed, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import View from '@carbon/icons/es/view/16';
import * as applicantsApi from '../../api/applicants';
import { listDivisions } from '../../api/references';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SelectInput from '../../components/SelectInput.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate, formatDateLong, formatDateTime, formatPeriod, formatTime } from '../../lib/format';
import { applicantSteps, gradeLabels, internshipTypeLabels, levelLabels, majorLabel, sourceLabels } from '../../lib/status';
import { useFilePreviewStore } from '../../stores/file-preview';
import { useToastStore } from '../../stores/toast';

const route = useRoute();
const toast = useToastStore();
const id = computed(() => Number(route.params.id));

const page = ref({ state: 'loading', data: null });
async function load() {
  try {
    page.value = { state: 'ready', data: await applicantsApi.getApplicant(id.value) };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', data: null };
  }
}
watch(id, load, { immediate: true });
const a = computed(() => page.value.data);
const request = computed(() => a.value.application.request);
const trail = computed(() => (a.value.status === 'ditolak'
  ? { current: a.value.interviews.length ? 'interview' : 'pengajuan_masuk', stopped: { label: 'Ditolak', reason: a.value.rejectReason } }
  : { current: a.value.status, stopped: null }));
const scheduled = computed(() => a.value?.interviews.find((i) => i.status === 'dijadwalkan') ?? null);

const actionError = ref('');
const files = useFilePreviewStore();

// Jadwal interview: tanggal dan jam diisi terpisah lalu digabung dengan zona WIB.
const scheduleDialog = ref(false);
const sched = reactive({ tanggal: '', jam: '09:00', zoomUrl: '', catatan: '', saving: false, error: '', errors: {} });
function openSchedule() {
  Object.assign(sched, { tanggal: '', jam: '09:00', zoomUrl: '', catatan: '', saving: false, error: '', errors: {} });
  scheduleDialog.value = true;
}
async function saveSchedule() {
  sched.saving = true;
  sched.error = '';
  sched.errors = {};
  if (!sched.tanggal || !sched.jam) {
    sched.errors = { scheduledAt: 'Isi tanggal dan jam interview.' };
    sched.saving = false;
    return;
  }
  try {
    page.value.data = await applicantsApi.scheduleInterview(id.value, {
      scheduledAt: `${sched.tanggal}T${sched.jam}:00+07:00`, zoomUrl: sched.zoomUrl, catatan: sched.catatan || undefined,
    });
    toast.success(sentOrHeld('Jadwal interview disimpan dan undangan dikirim ke email calon peserta PKL.', 'Jadwal interview disimpan. Undangannya ditahan karena pengiriman email sedang dimatikan.'));
    scheduleDialog.value = false;
  } catch (error) {
    if (error.details) sched.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else sched.error = error.message;
  } finally {
    sched.saving = false;
  }
}

const attending = ref(null);
async function attendance(interview, status) {
  actionError.value = '';
  attending.value = `${interview.id}-${status}`;
  try {
    page.value.data = await applicantsApi.recordAttendance(interview.id, { status });
    toast.success(status === 'hadir' ? 'Calon peserta PKL dicatat hadir.' : 'Calon peserta PKL dicatat tidak hadir.');
  } catch (error) {
    actionError.value = error.message;
  } finally {
    attending.value = null;
  }
}

// Terima: penempatan dan tanggal bawaan diambil dari kuota, HRD boleh mengubah sebelum menerima.
const acceptDialog = ref(false);
const divisions = ref([]);
const acc = reactive({ divisionId: null, workshopId: null, tanggalMasuk: '', tanggalSelesai: '', saving: false, error: '', errors: {} });
const workshopOptions = computed(() => {
  const division = divisions.value.find((dv) => dv.id === acc.divisionId);
  return [{ value: null, label: 'Belum ditentukan' }, ...(division?.workshops ?? []).map((w) => ({ value: w.id, label: w.name }))];
});
async function openAccept() {
  Object.assign(acc, {
    divisionId: request.value.divisionId, workshopId: request.value.workshopId, tanggalMasuk: request.value.periodeMulai, tanggalSelesai: request.value.periodeSelesai,
    saving: false, error: '', errors: {},
  });
  acceptDialog.value = true;
  if (!divisions.value.length) {
    try {
      divisions.value = (await listDivisions()).items;
    } catch (error) {
      acc.error = `Daftar divisi tidak dapat dimuat. ${error.message}`;
    }
  }
}
// Workshop dikosongkan hanya saat HRD mengganti divisi dan daftar divisi sudah termuat; pengisian awal tidak terpengaruh.
watch(() => acc.divisionId, (next, previous) => {
  if (!divisions.value.length || previous === null || next === previous) return;
  if (!workshopOptions.value.some((w) => w.value === acc.workshopId)) acc.workshopId = null;
});
async function saveAccept() {
  acc.saving = true;
  acc.error = '';
  acc.errors = {};
  try {
    const { data, message } = await applicantsApi.acceptApplicant(id.value, {
      divisionId: acc.divisionId, workshopId: acc.workshopId, tanggalMasuk: acc.tanggalMasuk, tanggalSelesai: acc.tanggalSelesai,
    });
    page.value.data = data;
    toast.success(message);
    acceptDialog.value = false;
  } catch (error) {
    if (error.details) acc.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else acc.error = error.message;
  } finally {
    acc.saving = false;
  }
}

const rejectDialog = ref(false);
const rej = reactive({ alasan: '', saving: false, error: '', fieldError: '' });
function openReject() {
  Object.assign(rej, { alasan: '', saving: false, error: '', fieldError: '' });
  rejectDialog.value = true;
}
async function saveReject() {
  rej.saving = true;
  rej.error = '';
  rej.fieldError = '';
  try {
    page.value.data = await applicantsApi.rejectApplicant(id.value, rej.alasan);
    toast.success(sentOrHeld('Calon peserta PKL ditolak dan diberi tahu lewat email.', 'Calon peserta PKL ditolak. Pemberitahuannya ditahan karena pengiriman email sedang dimatikan.'));
    rejectDialog.value = false;
  } catch (error) {
    if (error.details) rej.fieldError = error.details[0].message;
    else rej.error = error.message;
  } finally {
    rej.saving = false;
  }
}

// `ditahan` (2026-11-19): dulu tampil sebagai kode mentah saat pengiriman email dimatikan.
const deliveryLabel = { pending: 'menunggu dikirim', sent: 'terkirim', failed: 'gagal', ditahan: 'ditahan, belum dikirim' };
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat data calon peserta PKL…"
    />
    <section
      v-else-if="page.state !== 'ready'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        :kind="page.state === 'error' ? 'error' : 'empty'"
        :message="page.state === 'missing' ? 'Calon peserta PKL tidak ditemukan.' : 'Data calon peserta PKL tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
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
          :to="{ name: route.meta.menu ?? 'seleksi' }"
          :class="buttonClasses('secondary')"
        >
          Kembali ke daftar pendaftar
        </RouterLink>
      </StateMessage>
    </section>

    <template v-else>
      <header class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-3">
          <StatusChip :value="a.status" />
          <DocNumber :value="a.noRegistrasiPeserta" />
        </div>
        <h2 class="text-xl font-semibold md:text-2xl">
          {{ a.nama }}
        </h2>
        <p class="text-base text-teks-lembut">
          {{ a.application.school.name }}, {{ majorLabel(a) }}
        </p>
      </header>

      <!-- Pelamar boleh diterima tanpa MOU (keputusan klien 2026-11-11); MOU tetap wajib dilengkapi setelah bergabung. -->
      <InlineAlert
        v-if="a.mouAktif === false"
        tone="warn"
        title="Instansi belum memiliki MOU aktif"
      >
        Calon peserta PKL tetap bisa diterima. MOU dengan {{ a.application.school.name }} wajib dilengkapi setelah peserta bergabung; email penerimaan memintanya.
        <RouterLink
          :to="{ name: 'sekolah-detail', params: { id: a.application.school.id } }"
          class="text-tautan underline underline-offset-2"
        >Buka data instansi dan MOU</RouterLink>.
      </InlineAlert>

      <InlineAlert
        v-if="actionError"
        tone="bahaya"
      >
        {{ actionError }}
      </InlineAlert>

      <div class="grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div class="@container flex min-w-0 flex-col gap-4 lg:gap-6">
          <section class="flex flex-col gap-5 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
            <h3 class="sr-only">
              Tahap seleksi
            </h3>
            <StageTrail
              :steps="applicantSteps"
              :current="trail.current"
              :stopped="trail.stopped"
              label="Tahap seleksi"
            />
            <div
              v-if="['pengajuan_masuk', 'interview'].includes(a.status)"
              class="flex flex-col gap-2 border-t border-garis pt-4 sm:flex-row sm:flex-wrap"
            >
              <BaseButton
                v-if="a.status === 'pengajuan_masuk'"
                @click="openSchedule"
              >
                Jadwalkan interview
              </BaseButton>
              <template v-else>
                <BaseButton @click="openAccept">
                  Terima calon peserta PKL
                </BaseButton>
                <BaseButton
                  variant="secondary"
                  @click="openSchedule"
                >
                  {{ scheduled ? 'Jadwalkan ulang' : 'Jadwalkan interview lagi' }}
                </BaseButton>
              </template>
              <BaseButton
                variant="danger"
                @click="openReject"
              >
                Tolak
              </BaseButton>
            </div>
          </section>

          <!-- Data pelamar di kolom utama (2026-11-11): di kolom 24rem labelnya menumpuk di atas isi dan kartunya jauh lebih
               tinggi dari kolom kiri. Kolom kanan hanya memuat data pengajuan yang pendek. -->
          <section
            aria-labelledby="judul-pelamar"
            class="rounded-lg border border-garis bg-permukaan p-4 md:p-6"
          >
            <h3
              id="judul-pelamar"
              class="mb-4 text-lg font-semibold"
            >
              Data calon peserta PKL
            </h3>
            <dl class="grid gap-x-6 gap-y-1 text-base @md:grid-cols-[10rem_1fr] @md:gap-y-2">
              <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                NISN/NIM
              </dt>
              <dd class="font-mono text-teks">
                {{ a.nisnNim }}
              </dd>
              <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                Kontak
              </dt>
              <dd class="text-teks">
                <span class="block wrap-anywhere">{{ a.email }}</span>
                <span class="block tabular-nums">{{ a.phone }}</span>
              </dd>
              <!-- Siswa SMK/SMA yang mendaftar sendiri (2026-11-17): kelas, guru pembimbing, dan telepon sekolah; tanpa berkas. -->
              <template v-if="a.studentDetail?.kategori === 'siswa'">
                <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                  Kelas
                </dt>
                <dd class="text-teks">
                  {{ gradeLabels[a.studentDetail.kelas] ?? '–' }}
                </dd>
                <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                  Guru pembimbing
                </dt>
                <dd class="text-teks">
                  {{ a.studentDetail.guruPembimbing ?? '–' }}
                </dd>
                <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                  Telepon sekolah
                </dt>
                <dd class="tabular-nums text-teks">
                  {{ a.studentDetail.teleponInstansi ?? '–' }}
                </dd>
                <template v-if="a.studentDetail.motivasi">
                  <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                    Motivasi
                  </dt>
                  <dd class="whitespace-pre-line text-teks">
                    {{ a.studentDetail.motivasi }}
                  </dd>
                </template>
              </template>
              <!-- Lamaran mahasiswa yang melamar sendiri (2026-11-11): data studi, periode yang diminta, dan berkasnya. -->
              <template v-else-if="a.studentDetail">
                <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                  Telepon kampus
                </dt>
                <dd class="tabular-nums text-teks">
                  {{ a.studentDetail.teleponInstansi ?? '–' }}
                </dd>
                <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                  Studi
                </dt>
                <dd class="text-teks">
                  {{ levelLabels[a.studentDetail.jenjang] }}, semester {{ a.studentDetail.semester }}{{ a.studentDetail.ipk !== null ? `, IPK ${a.studentDetail.ipk.toFixed(2)}` : '' }}
                </dd>
                <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                  Jenis magang
                </dt>
                <dd class="text-teks">
                  {{ internshipTypeLabels[a.studentDetail.jenisMagang] }}
                </dd>
                <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                  Periode diminta
                </dt>
                <dd class="tabular-nums text-teks">
                  {{ formatPeriod(a.studentDetail.periodeMulai, a.studentDetail.periodeSelesai) }}
                </dd>
                <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                  Berkas
                </dt>
                <dd class="flex flex-col items-start">
                  <button
                    v-for="doc in [['CV', a.studentDetail.cv], ['KTM', a.studentDetail.ktm], ['Transkrip', a.studentDetail.transkrip]].filter(([, file]) => file)"
                    :key="doc[0]"
                    type="button"
                    class="inline-flex items-start gap-1.5 py-2.5 text-left text-tautan underline-offset-2 hover:underline md:py-0"
                    @click="files.openFile(doc[1])"
                  >
                    <AppIcon
                      :icon="View"
                      class="mt-1 shrink-0"
                    />
                    {{ doc[0] }}: {{ doc[1].originalName }}
                  </button>
                </dd>
                <template v-if="a.studentDetail.portofolioUrl">
                  <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                    Portofolio
                  </dt>
                  <dd class="break-all">
                    <a
                      :href="a.studentDetail.portofolioUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="text-tautan underline-offset-2 hover:underline"
                    >{{ a.studentDetail.portofolioUrl }}</a>
                  </dd>
                </template>
                <template v-if="a.studentDetail.motivasi">
                  <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                    Motivasi
                  </dt>
                  <dd class="max-w-prose whitespace-pre-line text-teks">
                    {{ a.studentDetail.motivasi }}
                  </dd>
                </template>
              </template>
            </dl>
          </section>

          <section
            v-if="a.participant"
            aria-labelledby="judul-peserta"
            class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
          >
            <h3
              id="judul-peserta"
              class="text-lg font-semibold"
            >
              Peserta PKL
            </h3>
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: a.participant.id } }"
              :class="[buttonClasses('secondary'), 'self-start max-sm:w-full']"
            >
              Buka di PKL Berjalan
            </RouterLink>
            <dl class="grid gap-x-6 gap-y-2 text-base @md:grid-cols-[10rem_1fr]">
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Kode peserta
              </dt>
              <dd><DocNumber :value="a.participant.kodePeserta" /></dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Status
              </dt>
              <dd><StatusChip :value="a.participant.status" /></dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Penempatan
              </dt>
              <dd class="text-teks">
                {{ a.participant.division.name }}{{ a.participant.workshop ? `, ${a.participant.workshop.name}` : '' }}
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Periode PKL
              </dt>
              <dd class="tabular-nums text-teks">
                {{ formatPeriod(a.participant.tanggalMasuk, a.participant.tanggalSelesai) }}
              </dd>
            </dl>
            <div
              v-for="letter in a.letters"
              :key="letter.id"
              class="flex flex-col gap-2 border-t border-garis pt-4"
            >
              <p class="text-sm font-medium text-teks-lembut">
                Surat balasan
              </p>
              <div class="flex flex-wrap items-center gap-3">
                <DocNumber :value="letter.nomor" />
                <button
                  type="button"
                  :class="buttonClasses('text', { compact: true })"
                  @click="files.openFile(letter.file)"
                >
                  <AppIcon :icon="View" />
                  Lihat PDF
                </button>
              </div>
              <ul class="flex flex-col gap-1 text-sm text-teks">
                <li
                  v-for="d in letter.deliveries"
                  :key="d.id"
                  class="break-all"
                >
                  {{ d.recipient }}: {{ deliveryLabel[d.status] ?? d.status }}{{ d.sentAt ? `, ${formatDateTime(d.sentAt)}` : '' }}
                </li>
              </ul>
            </div>
          </section>

          <section
            aria-labelledby="judul-interview"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h3
              id="judul-interview"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Interview
            </h3>
            <p
              v-if="!a.interviews.length"
              class="px-4 py-4 text-base text-teks-lembut md:px-6"
            >
              Belum ada jadwal interview.
            </p>
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="interview in a.interviews"
                :key="interview.id"
                class="flex flex-col gap-2 px-4 py-3 md:px-6"
              >
                <div class="flex flex-wrap items-center gap-3">
                  <StatusChip :value="interview.status" />
                  <span class="tabular-nums text-teks">{{ formatDateLong(interview.scheduledAt) }}, {{ formatTime(interview.scheduledAt) }}</span>
                </div>
                <a
                  :href="interview.zoomUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex min-h-11 items-center self-start break-all text-sm text-tautan underline underline-offset-2 md:min-h-0"
                >{{ interview.zoomUrl }}</a>
                <p
                  v-if="interview.catatan"
                  class="text-sm text-teks-lembut"
                >
                  Catatan: {{ interview.catatan }}
                </p>
                <div
                  v-if="interview.status === 'dijadwalkan' && a.status === 'interview'"
                  class="flex flex-col gap-2 sm:flex-row"
                >
                  <BaseButton
                    variant="secondary"
                    compact
                    :loading="attending === `${interview.id}-hadir`"
                    loading-text="Menyimpan…"
                    @click="attendance(interview, 'hadir')"
                  >
                    Catat hadir
                  </BaseButton>
                  <BaseButton
                    variant="text"
                    compact
                    :loading="attending === `${interview.id}-tidak_hadir`"
                    loading-text="Menyimpan…"
                    @click="attendance(interview, 'tidak_hadir')"
                  >
                    Catat tidak hadir
                  </BaseButton>
                </div>
              </li>
            </ul>
          </section>
        </div>
        <!-- Mulai 1280px kolom kanan menempel di atas saat isi kiri digulir, supaya kuota dan surat tetap terlihat. -->
        <div class="@container flex min-w-0 flex-col gap-4 lg:gap-6 xl:sticky xl:top-0">
          <section
            aria-labelledby="judul-pengajuan"
            class="rounded-lg border border-garis bg-permukaan p-4 md:p-6"
          >
            <h3
              id="judul-pengajuan"
              class="mb-4 text-lg font-semibold"
            >
              Data pengajuan
            </h3>
            <dl class="grid gap-x-6 gap-y-1 text-base @md:grid-cols-[10rem_1fr] @md:gap-y-2">
              <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                Program PKL
              </dt>
              <dd class="text-teks">
                {{ request.division.name }}{{ request.workshop ? `, ${request.workshop.name}` : '' }}
                <span class="block font-mono text-sm text-teks-lembut">{{ request.nomor }}</span>
                <span class="block text-sm tabular-nums text-teks-lembut">{{ formatPeriod(request.periodeMulai, request.periodeSelesai) }}, <span class="whitespace-nowrap">terisi {{ a.kuota.terisi }} dari {{ a.kuota.jumlah }}</span></span>
              </dd>
              <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                Pengajuan
              </dt>
              <dd class="text-teks">
                {{ sourceLabels[a.application.source] }}
                <span class="block font-mono text-sm text-teks-lembut whitespace-nowrap">{{ a.application.noRegistrasi }}</span>
                <span class="block text-sm tabular-nums text-teks-lembut">{{ formatDate(a.application.submittedAt) }}</span>
              </dd>
              <!-- Lamaran mahasiswa diajukan pelamarnya sendiri, jadi Pemohon hanya untuk pengajuan sekolah/kampus. -->
              <template v-if="a.application.source === 'sekolah'">
                <dt class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0">
                  Pemohon
                </dt>
                <dd class="text-teks">
                  {{ a.application.contactName }}
                  <span class="block text-sm wrap-anywhere text-teks-lembut">{{ a.application.contactEmail }}</span>
                </dd>
              </template>
              <!-- Siswa yang mendaftar sendiri tidak mengunggah surat pengantar sekolah (2026-11-17). -->
              <dt
                v-if="a.application.surat"
                class="text-sm text-teks-lembut not-first:mt-3 sm:pt-0.5 @md:not-first:mt-0"
              >
                {{ a.studentDetail ? 'Surat pengantar kampus' : 'Surat pengajuan' }}
              </dt>
              <dd v-if="a.application.surat">
                <button
                  type="button"
                  class="inline-flex items-start gap-1.5 py-2.5 text-left text-tautan underline-offset-2 hover:underline md:py-0"
                  @click="files.openFile(a.application.surat)"
                >
                  <AppIcon
                    :icon="View"
                    class="mt-1 shrink-0"
                  />
                  {{ a.application.surat.originalName }}
                </button>
              </dd>
            </dl>
          </section>
        </div>
      </div>
    </template>

    <BaseDialog
      v-model:open="scheduleDialog"
      :title="scheduled ? 'Jadwalkan ulang interview' : 'Jadwalkan interview'"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveSchedule"
      >
        <p class="text-base text-teks">
          Undangan berisi tanggal, jam, dan tautan Zoom dikirim ke {{ a?.email }}.<template v-if="scheduled">
            Jadwal sebelumnya ditutup.
          </template>
        </p>
        <InlineAlert
          v-if="sched.error"
          tone="bahaya"
        >
          {{ sched.error }}
        </InlineAlert>
        <div class="grid gap-4 md:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Tanggal"
            :error="sched.errors.scheduledAt"
          >
            <TextInput
              :id="field.id"
              v-model="sched.tanggal"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Jam (WIB)"
          >
            <TextInput
              :id="field.id"
              v-model="sched.jam"
              type="time"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <BaseField
          v-slot="field"
          label="Tautan Zoom"
          :error="sched.errors.zoomUrl"
        >
          <TextInput
            :id="field.id"
            v-model="sched.zoomUrl"
            type="url"
            inputmode="url"
            placeholder="https://zoom.us/j/…"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Catatan untuk calon peserta PKL"
          optional
        >
          <TextArea
            :id="field.id"
            v-model="sched.catatan"
            :rows="3"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="scheduleDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="sched.saving"
            loading-text="Mengirim undangan…"
          >
            Simpan dan kirim undangan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="acceptDialog"
      title="Terima calon peserta PKL"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveAccept"
      >
        <p class="text-base text-teks">
          {{ a?.nama }} menjadi peserta PKL. Surat balasan dibuat otomatis dan {{ sentOrHeld('dikirim ke email peserta dan pemohon.', 'emailnya ditahan karena pengiriman sedang dimatikan.') }}
          <span class="block text-sm tabular-nums text-teks-lembut">Kuota terisi {{ a?.kuota.terisi }} dari {{ a?.kuota.jumlah }} sebelum penerimaan ini.</span>
        </p>
        <InlineAlert
          v-if="a?.mouAktif === false"
          tone="warn"
        >
          {{ a.application.school.name }} belum memiliki MOU aktif. Penerimaan tetap bisa dilakukan; email penerimaan meminta {{ a.application.source === 'siswa' ? 'mahasiswa menyampaikan ke kampusnya' : 'instansi mengunggah MOU' }}, dan instansinya tercatat di Monitoring sampai MOU aktif.
        </InlineAlert>
        <InlineAlert
          v-if="acc.error"
          tone="bahaya"
        >
          {{ acc.error }}
        </InlineAlert>
        <div class="grid gap-4 md:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Divisi"
            :error="acc.errors.divisionId"
          >
            <SelectInput
              :id="field.id"
              v-model="acc.divisionId"
              :options="divisions.map((dv) => ({ value: dv.id, label: dv.name }))"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Workshop"
            :error="acc.errors.workshopId"
          >
            <SelectInput
              :id="field.id"
              v-model="acc.workshopId"
              :options="workshopOptions"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Tanggal masuk"
            :error="acc.errors.tanggalMasuk"
          >
            <TextInput
              :id="field.id"
              v-model="acc.tanggalMasuk"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Tanggal selesai"
            :error="acc.errors.tanggalSelesai"
          >
            <TextInput
              :id="field.id"
              v-model="acc.tanggalSelesai"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="acceptDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="acc.saving"
            loading-text="Memproses penerimaan…"
          >
            Terima dan kirim surat balasan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="rejectDialog"
      title="Tolak calon peserta PKL"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveReject"
      >
        <p class="text-base text-teks">
          Alasan dikirim ke email {{ a?.nama }} dan pemohon. Jadwal interview yang belum terlaksana dibatalkan.
        </p>
        <InlineAlert
          v-if="rej.error"
          tone="bahaya"
        >
          {{ rej.error }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Alasan penolakan"
          :error="rej.fieldError"
        >
          <TextArea
            :id="field.id"
            v-model="rej.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="rejectDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="danger"
            :loading="rej.saving"
            loading-text="Menyimpan…"
          >
            Tolak calon peserta PKL
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
