<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import Download from '@carbon/icons/es/download/16';
import { downloadFile } from '../../api/files';
import * as participantsApi from '../../api/participants';
import { setDbisActivation } from '../../api/dbis';
import { createExtension } from '../../api/extensions';
import { approveLetter, generateLetter, listLetters, sendLetter } from '../../api/letters';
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
import { formatDate, formatDateLong, formatDateTime, formatPeriod } from '../../lib/format';
import { documentLabels, letterTypeLabels, ownerLabels, participantSteps, statusLabel } from '../../lib/status';
import { today } from '../../lib/today';
import { useToastStore } from '../../stores/toast';

const route = useRoute();
const toast = useToastStore();
const id = computed(() => Number(route.params.id));

const page = ref({ state: 'loading', p: null, history: [] });
const divisions = ref([]);
async function load() {
  try {
    const [p, history] = await Promise.all([participantsApi.getParticipant(id.value), participantsApi.participantHistory(id.value)]);
    page.value = { state: 'ready', p, history: history.items };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', p: null, history: [] };
  }
}
watch(id, load, { immediate: true });
const p = computed(() => page.value.p);
const place = computed(() => [p.value.division.name, p.value.workshop?.name].filter(Boolean).join(', '));
const stopped = computed(() => (['mengundurkan_diri', 'dikembalikan'].includes(p.value.status) ? { label: statusLabel(p.value.status) } : null));
async function refresh(updated) {
  page.value.p = updated;
  page.value.history = (await participantsApi.participantHistory(id.value)).items;
}

const actionError = ref('');
const busy = ref('');
async function run(key, fn, success) {
  actionError.value = '';
  busy.value = key;
  try {
    const result = await fn();
    if (result) await refresh(result);
    toast.success(success);
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = '';
  }
}
const download = (file) => downloadFile(file.id, file.originalName).catch((error) => { actionError.value = error.message; });
const verify = (type) => run(`verify-${type}`, () => participantsApi.verifyDocument(id.value, type, { status: 'terverifikasi' }), `${documentLabels[type]} diverifikasi.`);
const complete = () => run('complete', () => participantsApi.markDataComplete(id.value), 'Status peserta menjadi Data Lengkap.');
const toggleDbis = () => run('dbis', () => setDbisActivation(id.value, p.value.dbisStatus === 'aktif' ? 'belum' : 'aktif'), 'Status akun DBIS disimpan.');
const resendLink = () => run('link', async () => { await participantsApi.resendDataLink(id.value); return null; }, 'Tautan data diri baru dikirim ke email peserta.');

const rejectDialog = ref(false);
const rej = reactive({ type: '', note: '', saving: false, error: '' });
function openReject(type) {
  Object.assign(rej, { type, note: '', saving: false, error: '' });
  rejectDialog.value = true;
}
async function saveReject() {
  rej.saving = true;
  rej.error = '';
  try {
    await refresh(await participantsApi.verifyDocument(id.value, rej.type, { status: 'ditolak', note: rej.note }));
    toast.success(`${documentLabels[rej.type]} ditolak. Kirim tautan baru agar peserta mengunggah ulang.`);
    rejectDialog.value = false;
  } catch (error) {
    rej.error = error.details?.[0]?.message ?? error.message;
  } finally {
    rej.saving = false;
  }
}

// Ubah penempatan atau tanggal PKL: alasan wajib dan tercatat di audit log.
const workDialog = ref(false);
const work = reactive({ divisionId: null, workshopId: null, tanggalMasuk: '', tanggalSelesai: '', alasan: '', saving: false, error: '', errors: {} });
const workshopOptions = computed(() => {
  const division = divisions.value.find((dv) => dv.id === work.divisionId);
  return [{ value: null, label: 'Belum ditentukan' }, ...(division?.workshops ?? []).map((w) => ({ value: w.id, label: w.name }))];
});
async function openWork() {
  if (!divisions.value.length) divisions.value = (await listDivisions().catch(() => ({ items: [] }))).items;
  Object.assign(work, {
    divisionId: p.value.divisionId, workshopId: p.value.workshopId, tanggalMasuk: p.value.tanggalMasuk, tanggalSelesai: p.value.tanggalSelesai,
    alasan: '', saving: false, error: '', errors: {},
  });
  workDialog.value = true;
}
async function saveWork() {
  work.saving = true;
  work.error = '';
  work.errors = {};
  const changes = {};
  for (const key of ['divisionId', 'workshopId', 'tanggalMasuk', 'tanggalSelesai']) if (work[key] !== p.value[key]) changes[key] = work[key];
  if (!Object.keys(changes).length) {
    work.error = 'Tidak ada yang diubah.';
    work.saving = false;
    return;
  }
  try {
    await refresh(await participantsApi.updateParticipant(id.value, { ...changes, alasan: work.alasan }));
    toast.success('Penempatan dan tanggal PKL disimpan.');
    workDialog.value = false;
  } catch (error) {
    if (error.details) work.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else work.error = error.message;
  } finally {
    work.saving = false;
  }
}

// Riwayat dari audit log, dibahasakan untuk dibaca HRD.
const fieldLabels = {
  tanggalMasuk: 'tanggal masuk', tanggalSelesai: 'tanggal selesai', divisionId: 'divisi', workshopId: 'workshop', tempatLahir: 'tempat lahir',
  tanggalLahir: 'tanggal lahir', alamat: 'alamat', phone: 'HP', phoneWali: 'HP wali', kodePeserta: 'kode peserta', status: 'status', dbisStatus: 'DBIS',
};
const nameOf = (field, value) => {
  if (value === null || value === undefined) return 'kosong';
  if (field === 'divisionId') return divisions.value.find((dv) => dv.id === value)?.name ?? `divisi #${value}`;
  if (field === 'workshopId') return divisions.value.flatMap((dv) => dv.workshops).find((w) => w.id === value)?.name ?? `workshop #${value}`;
  if (field === 'status' || field === 'dbisStatus') return statusLabel(value);
  if (/^tanggal/.test(field)) return formatDate(value);
  return String(value);
};
const actionLabels = { dbis: 'Status akun DBIS diubah', create: 'Peserta tercatat', data_diri: 'Peserta mengirim data diri', update: 'Data diri diubah HRD', update_penempatan: 'Penempatan atau tanggal diubah', status: 'Status diubah' };
function describe(entry) {
  const changes = Object.keys(entry.newValue ?? {})
    .filter((f) => fieldLabels[f] && entry.oldValue && f in entry.oldValue)
    .map((f) => `${fieldLabels[f]}: ${nameOf(f, entry.oldValue[f])} menjadi ${nameOf(f, entry.newValue[f])}`);
  return { title: actionLabels[entry.action] ?? entry.action, changes };
}
watch(() => page.value.history, async (history) => {
  if (history.some((h) => h.action === 'update_penempatan') && !divisions.value.length) divisions.value = (await listDivisions({ includeInactive: 'true' }).catch(() => ({ items: [] }))).items;
});

// Surat dan tindakan lanjut (Fase 7).
const letterList = ref([]);
async function loadLetters() {
  letterList.value = (await listLetters({ participantId: id.value, limit: 50, sort: '-createdAt' }).catch(() => ({ items: [] }))).items;
}
watch(id, loadLetters, { immediate: true });
const canExtend = computed(() => ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'].includes(p.value.status) && p.value.tanggalSelesai >= today());
const canEnd = computed(() => ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'].includes(p.value.status));
async function letterAction(key, fn, message) {
  actionError.value = '';
  busy.value = key;
  try {
    await fn();
    await loadLetters();
    toast.success(message);
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = '';
  }
}
const makeCertificate = () => letterAction('keterangan', () => generateLetter({ type: 'keterangan_pkl', participantId: id.value }), 'Surat keterangan dibuat sebagai draft. Setujui lalu kirim.');
const approveOne = (letter) => letterAction(`approve-${letter.id}`, () => approveLetter(letter.id), 'Surat disetujui.');
const sendOne = (letter) => letterAction(`send-${letter.id}`, () => sendLetter(letter.id), 'Surat dikirim ke peserta dan sekolah.');

const extDialog = ref(false);
const ext = reactive({ tanggalSelesaiBaru: '', alasan: '', saving: false, error: '', errors: {} });
function openExtension() {
  Object.assign(ext, { tanggalSelesaiBaru: '', alasan: '', saving: false, error: '', errors: {} });
  extDialog.value = true;
}
async function saveExtension() {
  ext.saving = true;
  ext.error = '';
  ext.errors = {};
  try {
    const { message } = await createExtension({ participantId: id.value, tanggalSelesaiBaru: ext.tanggalSelesaiBaru, alasan: ext.alasan });
    toast.success(`${message} Menunggu persetujuan Divisi.`);
    extDialog.value = false;
  } catch (error) {
    if (error.details) ext.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else ext.error = error.message;
  } finally {
    ext.saving = false;
  }
}

const endDialog = ref(false);
const ending = reactive({ status: 'dikembalikan', alasan: '', saving: false, error: '', fieldError: '' });
function openEnd() {
  Object.assign(ending, { status: 'dikembalikan', alasan: '', saving: false, error: '', fieldError: '' });
  endDialog.value = true;
}
async function saveEnd() {
  ending.saving = true;
  ending.error = '';
  ending.fieldError = '';
  try {
    await refresh(await participantsApi.endParticipation(id.value, { status: ending.status, alasan: ending.alasan }));
    await loadLetters();
    toast.success(ending.status === 'dikembalikan' ? 'Peserta dikembalikan. Periksa surat pengembalian lalu kirim.' : 'Peserta dicatat mengundurkan diri.');
    endDialog.value = false;
  } catch (error) {
    if (error.details) ending.fieldError = error.details.find((d) => d.field === 'alasan')?.message ?? error.details[0].message;
    else ending.error = error.message;
  } finally {
    ending.saving = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat data peserta…"
    />
    <section
      v-else-if="page.state !== 'ready'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        :kind="page.state === 'error' ? 'error' : 'empty'"
        :message="page.state === 'missing' ? 'Peserta tidak ditemukan.' : 'Data peserta tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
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
          :to="{ name: 'peserta' }"
          :class="buttonClasses('secondary')"
        >
          Kembali ke Master Data
        </RouterLink>
      </StateMessage>
    </section>

    <template v-else>
      <RouterLink
        :to="{ name: 'peserta' }"
        class="inline-flex h-11 items-center self-start text-sm text-primer underline-offset-2 hover:underline"
      >
        Kembali ke Master Data
      </RouterLink>
      <header class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-3">
          <StatusChip :value="p.status" />
          <DocNumber :value="p.kodePeserta" />
        </div>
        <h2 class="text-xl font-semibold md:text-2xl">
          {{ p.nama }}
        </h2>
        <p class="text-base text-teks-lembut">
          {{ p.school.name }}, {{ p.major.name }}
        </p>
      </header>

      <InlineAlert
        v-if="p.isMinor"
        tone="info"
      >
        <template v-if="p.persetujuanWaliAt">
          Peserta berusia di bawah 18 tahun. Persetujuan orang tua atau wali dinyatakan di form data diri pada {{ formatDateTime(p.persetujuanWaliAt) }}.
        </template>
        <template v-else>
          Peserta berusia di bawah 18 tahun dan belum menyatakan persetujuan orang tua atau wali. Gunakan Kirim tautan data diri baru agar peserta mengisinya.
        </template>
      </InlineAlert>
      <InlineAlert
        v-if="actionError"
        tone="bahaya"
      >
        {{ actionError }}
      </InlineAlert>

      <div class="@container grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div class="contents xl:@container xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
          <section class="flex flex-col gap-5 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
            <h3 class="sr-only">
              Tahap peserta
            </h3>
            <StageTrail
              :steps="participantSteps"
              :current="stopped ? 'menunggu_data' : p.status"
              :stopped="stopped"
              label="Tahap peserta"
            />
            <div
              v-if="p.status === 'menunggu_data'"
              class="flex flex-col gap-2 border-t border-garis pt-4 sm:flex-row sm:flex-wrap"
            >
              <BaseButton
                :loading="busy === 'complete'"
                loading-text="Memeriksa…"
                @click="complete"
              >
                Tandai data lengkap
              </BaseButton>
              <BaseButton
                variant="secondary"
                :loading="busy === 'link'"
                loading-text="Mengirim…"
                @click="resendLink"
              >
                Kirim tautan data diri baru
              </BaseButton>
            </div>
          </section>

          <section
            aria-labelledby="judul-dokumen"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h3
              id="judul-dokumen"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Dokumen
            </h3>
            <p
              v-if="!p.documents.length"
              class="px-4 py-4 text-base text-teks-lembut md:px-6"
            >
              Peserta belum mengirim data diri dan dokumen.
            </p>
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="doc in p.documents"
                :key="doc.id"
                class="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6"
              >
                <div class="flex flex-col gap-1">
                  <span class="flex flex-wrap items-center gap-2">
                    <span class="font-medium text-teks">{{ documentLabels[doc.type] }}</span>
                    <StatusChip :value="doc.status" />
                  </span>
                  <button
                    type="button"
                    class="inline-flex min-h-11 items-center gap-1.5 self-start text-left text-sm text-primer underline-offset-2 hover:underline md:min-h-0"
                    @click="download(doc.file)"
                  >
                    <AppIcon :icon="Download" />
                    {{ doc.file.originalName }}
                  </button>
                  <span
                    v-if="doc.note"
                    class="text-sm text-teks-lembut"
                  >Catatan: {{ doc.note }}</span>
                </div>
                <div
                  v-if="p.status === 'menunggu_data' && doc.status !== 'terverifikasi'"
                  class="flex flex-col gap-2 sm:flex-row"
                >
                  <BaseButton
                    v-if="doc.status === 'diunggah'"
                    variant="secondary"
                    compact
                    :loading="busy === `verify-${doc.type}`"
                    loading-text="Menyimpan…"
                    @click="verify(doc.type)"
                  >
                    Verifikasi
                  </BaseButton>
                  <BaseButton
                    v-if="doc.status === 'diunggah'"
                    variant="text"
                    compact
                    @click="openReject(doc.type)"
                  >
                    Tolak
                  </BaseButton>
                </div>
              </li>
            </ul>
          </section>

          <section class="max-xl:order-2 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
            <h3 class="mb-4 text-lg font-semibold">
              Data diri dan rekening
            </h3>
            <dl class="grid gap-x-6 gap-y-2 text-base @md:grid-cols-[10rem_1fr]">
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                NISN/NIM
              </dt>
              <dd class="font-mono text-teks">
                {{ p.nisnNim }}
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Tempat, tanggal lahir
              </dt>
              <dd class="text-teks">
                {{ p.tempatLahir && p.tanggalLahir ? `${p.tempatLahir}, ${formatDateLong(p.tanggalLahir)}` : 'Belum diisi' }}
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Alamat
              </dt>
              <dd class="max-w-prose text-teks">
                {{ p.alamat || 'Belum diisi' }}
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Kontak
              </dt>
              <dd class="break-all text-teks">
                {{ [p.email, p.phone].filter(Boolean).join(', ') }}
                <span
                  v-if="p.phoneWali"
                  class="block text-teks-lembut"
                >Wali: {{ p.phoneWali }}</span>
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Rekening
              </dt>
              <dd class="text-teks">
                <template v-if="p.noRekening">
                  {{ p.bankName }}, <span class="font-mono">{{ p.noRekening }}</span>
                  <span class="block text-teks-lembut">a.n. {{ p.namaPemilikRekening }} ({{ ownerLabels[p.hubunganPemilik] }})</span>
                </template>
                <template v-else>
                  Belum diisi
                </template>
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Akun DBIS
              </dt>
              <dd class="flex flex-wrap items-center gap-3 text-teks">
                <StatusChip :value="p.dbisStatus" />
                <BaseButton
                  v-if="['data_lengkap', 'siap_mulai', 'aktif'].includes(p.status)"
                  variant="text"
                  compact
                  :loading="busy === 'dbis'"
                  loading-text="Menyimpan…"
                  @click="toggleDbis"
                >
                  {{ p.dbisStatus === 'aktif' ? 'Tandai belum aktif' : 'Tandai aktif' }}
                </BaseButton>
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Email terverifikasi
              </dt>
              <dd class="tabular-nums text-teks">
                {{ p.emailVerifiedAt ? formatDateTime(p.emailVerifiedAt) : 'Belum' }}
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Pengajuan
              </dt>
              <dd>
                <RouterLink
                  :to="{ name: 'seleksi-detail', params: { id: p.applicant.id } }"
                  class="inline-flex min-h-11 items-center font-mono text-sm text-primer underline-offset-2 hover:underline md:min-h-0"
                >
                  {{ p.applicant.noRegistrasiPeserta }}
                </RouterLink>
              </dd>
            </dl>
          </section>

          <section
            aria-labelledby="judul-surat"
            class="max-xl:order-2 rounded-lg border border-garis bg-permukaan"
          >
            <div class="flex flex-col gap-3 border-b border-garis px-4 py-3 md:px-6 @3xl:flex-row @3xl:items-center @3xl:justify-between">
              <h3
                id="judul-surat"
                class="text-lg font-semibold"
              >
                Surat dan tindakan lanjut
              </h3>
              <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <BaseButton
                  v-if="canExtend"
                  variant="secondary"
                  compact
                  @click="openExtension"
                >
                  Ajukan perpanjangan
                </BaseButton>
                <BaseButton
                  v-if="['aktif', 'selesai'].includes(p.status)"
                  variant="secondary"
                  compact
                  :loading="busy === 'keterangan'"
                  loading-text="Membuat…"
                  @click="makeCertificate"
                >
                  Buat surat keterangan PKL
                </BaseButton>
                <BaseButton
                  v-if="canEnd"
                  variant="text"
                  compact
                  @click="openEnd"
                >
                  Akhiri PKL
                </BaseButton>
              </div>
            </div>
            <p
              v-if="!letterList.length"
              class="px-4 py-4 text-base text-teks-lembut md:px-6"
            >
              Belum ada surat untuk peserta ini.
            </p>
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="letter in letterList"
                :key="letter.id"
                class="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6"
              >
                <div class="flex flex-col gap-1">
                  <span class="flex flex-wrap items-center gap-2">
                    <StatusChip :value="letter.status" />
                    <span class="text-sm font-medium text-teks">{{ letterTypeLabels[letter.type] }}</span>
                    <span class="font-mono text-sm text-teks-lembut">{{ letter.nomor }}</span>
                  </span>
                  <span
                    v-if="letter.deliveries.length"
                    class="text-sm text-teks-lembut"
                  >{{ letter.deliveries.filter((x) => x.status === 'sent').length }} dari {{ letter.deliveries.length }} email terkirim</span>
                </div>
                <div class="flex flex-col gap-2 sm:flex-row">
                  <BaseButton
                    variant="text"
                    compact
                    @click="download(letter.file)"
                  >
                    Unduh PDF
                  </BaseButton>
                  <BaseButton
                    v-if="letter.status === 'draft'"
                    variant="secondary"
                    compact
                    :loading="busy === `approve-${letter.id}`"
                    loading-text="Menyimpan…"
                    @click="approveOne(letter)"
                  >
                    Setujui
                  </BaseButton>
                  <BaseButton
                    v-if="letter.status === 'disetujui'"
                    variant="secondary"
                    compact
                    :loading="busy === `send-${letter.id}`"
                    loading-text="Mengirim…"
                    @click="sendOne(letter)"
                  >
                    Kirim
                  </BaseButton>
                </div>
              </li>
            </ul>
          </section>
        </div>
        <div class="contents xl:@container xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
          <section class="max-xl:order-1 flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="text-lg font-semibold">
                Penempatan dan periode
              </h3>
              <BaseButton
                variant="secondary"
                compact
                @click="openWork"
              >
                Ubah penempatan atau tanggal
              </BaseButton>
            </div>
            <dl class="grid gap-x-6 gap-y-2 text-base @md:grid-cols-[10rem_1fr]">
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Penempatan
              </dt>
              <dd class="text-teks">
                {{ place }}
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Periode PKL
              </dt>
              <dd class="tabular-nums text-teks">
                {{ formatPeriod(p.tanggalMasuk, p.tanggalSelesai) }}
              </dd>
            </dl>
          </section>

          <section
            aria-labelledby="judul-riwayat"
            class="max-xl:order-3 rounded-lg border border-garis bg-permukaan"
          >
            <h3
              id="judul-riwayat"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Riwayat perubahan
            </h3>
            <ol class="divide-y divide-garis">
              <li
                v-for="entry in page.history"
                :key="entry.id"
                class="flex flex-col gap-1 px-4 py-3 md:px-6"
              >
                <span class="text-sm font-medium text-teks">{{ describe(entry).title }}</span>
                <span
                  v-for="line in describe(entry).changes"
                  :key="line"
                  class="text-sm text-teks"
                >{{ line }}</span>
                <span
                  v-if="entry.reason"
                  class="text-sm text-teks"
                >Alasan: {{ entry.reason }}</span>
                <span class="text-xs tabular-nums text-teks-samar">{{ entry.user?.name ?? 'Peserta atau sistem' }}, {{ formatDateTime(entry.createdAt) }}</span>
              </li>
            </ol>
          </section>
        </div>
      </div>
    </template>

    <BaseDialog
      v-model:open="rejectDialog"
      :title="`Tolak ${documentLabels[rej.type] ?? 'dokumen'}`"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveReject"
      >
        <p class="text-base text-teks">
          Catatan ini tampil di formulir data diri saat peserta membuka tautan baru.
        </p>
        <BaseField
          v-slot="field"
          label="Alasan penolakan"
          :error="rej.error"
        >
          <TextArea
            :id="field.id"
            v-model="rej.note"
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
            Tolak dokumen
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="workDialog"
      title="Ubah penempatan atau tanggal PKL"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveWork"
      >
        <InlineAlert
          v-if="work.error"
          tone="bahaya"
        >
          {{ work.error }}
        </InlineAlert>
        <div class="grid gap-4 md:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Divisi"
            :error="work.errors.divisionId"
          >
            <SelectInput
              :id="field.id"
              v-model="work.divisionId"
              :options="divisions.map((dv) => ({ value: dv.id, label: dv.name }))"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Workshop"
            :error="work.errors.workshopId"
          >
            <SelectInput
              :id="field.id"
              v-model="work.workshopId"
              :options="workshopOptions"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Tanggal masuk"
            :error="work.errors.tanggalMasuk"
          >
            <TextInput
              :id="field.id"
              v-model="work.tanggalMasuk"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Tanggal selesai"
            :error="work.errors.tanggalSelesai"
          >
            <TextInput
              :id="field.id"
              v-model="work.tanggalSelesai"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <BaseField
          v-slot="field"
          label="Alasan perubahan"
          hint="Wajib. Tercatat di riwayat perubahan peserta."
          :error="work.errors.alasan"
        >
          <TextArea
            :id="field.id"
            v-model="work.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="workDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="work.saving"
            loading-text="Menyimpan…"
          >
            Simpan perubahan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
    <BaseDialog
      v-model:open="extDialog"
      title="Ajukan perpanjangan PKL"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveExtension"
      >
        <p class="text-base text-teks">
          Perpanjangan perlu disetujui Divisi lalu HRD. Setelah disetujui, tanggal selesai berubah dan surat perpanjangan dikirim ke peserta dan sekolah.
        </p>
        <InlineAlert
          v-if="ext.error"
          tone="bahaya"
        >
          {{ ext.error }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Tanggal selesai baru"
          :hint="p ? `Sekarang ${formatDate(p.tanggalSelesai)}.` : ''"
          :error="ext.errors.tanggalSelesaiBaru"
        >
          <TextInput
            :id="field.id"
            v-model="ext.tanggalSelesaiBaru"
            type="date"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Alasan perpanjangan"
          :error="ext.errors.alasan"
        >
          <TextArea
            :id="field.id"
            v-model="ext.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="extDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="ext.saving"
            loading-text="Mengajukan…"
          >
            Ajukan perpanjangan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="endDialog"
      title="Akhiri PKL sebelum waktunya"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveEnd"
      >
        <InlineAlert
          v-if="ending.error"
          tone="bahaya"
        >
          {{ ending.error }}
        </InlineAlert>
        <fieldset class="flex flex-col">
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Status akhir
          </legend>
          <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
            <input
              v-model="ending.status"
              type="radio"
              value="dikembalikan"
              class="mt-1 size-4 accent-primer"
            >
            <span>Dikembalikan ke sekolah <span class="block text-sm text-teks-lembut">Surat pengembalian dibuat sebagai draft untuk diperiksa lalu dikirim.</span></span>
          </label>
          <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
            <input
              v-model="ending.status"
              type="radio"
              value="mengundurkan_diri"
              class="mt-1 size-4 accent-primer"
            >
            <span>Mengundurkan diri</span>
          </label>
        </fieldset>
        <BaseField
          v-slot="field"
          label="Alasan"
          :error="ending.fieldError"
        >
          <TextArea
            :id="field.id"
            v-model="ending.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <p class="text-sm text-teks-lembut">
          Kuota tidak dibuka lagi otomatis. Status ini tidak bisa dibatalkan dari aplikasi.
        </p>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="endDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="danger"
            :loading="ending.saving"
            loading-text="Menyimpan…"
          >
            Akhiri PKL
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
