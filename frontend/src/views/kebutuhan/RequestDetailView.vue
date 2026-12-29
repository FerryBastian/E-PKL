<script setup>
import { computed, inject, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import * as requestsApi from '../../api/requests';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListItemsInput from '../../components/ListItemsInput.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate, formatDateLong, formatDateTime, formatPeriod } from '../../lib/format';
import { audienceLabels, requestSteps, requestTypeLabels } from '../../lib/status';
import { useQueryDialog } from '../../lib/use-query-dialog';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';
import { CLOSE_DETAIL, DRAWER_FOOTER } from '../../lib/detail-modal';
import AddApplicantDialog from './AddApplicantDialog.vue';
import RequestDrawer from './RequestDrawer.vue';
import RequestFormDialog from './RequestFormDialog.vue';

const route = useRoute();
const auth = useAuthStore();
const toast = useToastStore();
const id = computed(() => Number(route.params.id));
const isStaff = auth.hasRole('admin', 'hrd');
const isDivisi = auth.hasRole('divisi');

const page = ref({ state: 'loading', request: null });
async function load() {
  try {
    page.value = { state: 'ready', request: await requestsApi.getRequest(id.value) };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', request: null };
  }
}
watch(id, load, { immediate: true });
const request = computed(() => page.value.request);
const { open: editOpen } = useQueryDialog('ubah');
if (!isDivisi && !isStaff) editOpen.value = false;

// Perlu Revisi tampil sebagai tahap Diajukan dengan label sendiri; Ditolak menghentikan alur di tahap Diajukan. Kuota yang
// ditutup HRD sebelum penuh tetap berstatus Terpenuhi, tahap terakhirnya diberi label Ditutup HRD.
const trail = computed(() => {
  const r = request.value;
  if (r.status === 'ditolak') return { steps: requestSteps, current: 'diajukan', stopped: { label: 'Ditolak', reason: r.reviewNote } };
  if (r.status === 'perlu_revisi') {
    return { steps: requestSteps.map((s) => (s.key === 'diajukan' ? { ...s, label: 'Perlu Revisi' } : s)), current: 'diajukan', stopped: null };
  }
  if (r.closedAt) return { steps: requestSteps.map((s) => (s.key === 'terpenuhi' ? { ...s, label: 'Ditutup HRD' } : s)), current: r.status, stopped: null };
  return { steps: requestSteps, current: r.status, stopped: null };
});
const place = computed(() => [request.value.division.name, request.value.workshop?.name ?? 'semua workshop'].join(', '));

const actionError = ref('');
const submitting = ref(false);

// Hapus draft (audit 2026-11-19): draft yang tidak jadi diajukan tidak lagi tertinggal di daftar dan antrean.
const closeDetail = inject(CLOSE_DETAIL, null);
const deleteOpen = ref(false);
const deleting = ref(false);
const deleteError = ref('');
async function confirmDelete() {
  deleteError.value = '';
  deleting.value = true;
  try {
    await requestsApi.deleteRequest(id.value);
    deleteOpen.value = false;
    toast.success('Draft pengajuan dihapus.');
    if (closeDetail) closeDetail();
  } catch (error) {
    deleteError.value = error.message;
  } finally {
    deleting.value = false;
  }
}
async function submit() {
  actionError.value = '';
  submitting.value = true;
  try {
    page.value.request = await requestsApi.submitRequest(id.value);
    toast.success(`Pengajuan ${page.value.request.nomor} dikirim ke HRD.`);
  } catch (error) {
    actionError.value = error.details ? `${error.message} ${error.details.map((d) => d.message).join(' ')}` : error.message;
  } finally {
    submitting.value = false;
  }
}

// Dialog review HRD. Catatan wajib untuk tolak (dicek juga di backend). Minta revisi dihapus 2026-11-20: HRD merevisi
// isi pengajuan sendiri lewat Ubah pengajuan.
const reviewConfig = {
  disetujui: { title: 'Setujui pengajuan', button: 'Setujui pengajuan', variant: 'primary', noteLabel: 'Catatan untuk Divisi', noteOptional: true },
  ditolak: { title: 'Tolak pengajuan', button: 'Tolak pengajuan', variant: 'danger', noteLabel: 'Alasan penolakan' },
};
const reviewDialog = ref(false);
const review = reactive({ keputusan: 'disetujui', catatan: '', jumlah: '', saving: false, error: '', errors: {} });
function openReview(keputusan) {
  Object.assign(review, { keputusan, catatan: '', jumlah: String(request.value.jumlah), saving: false, error: '', errors: {} });
  reviewDialog.value = true;
}
async function confirmReview() {
  review.saving = true;
  review.error = '';
  review.errors = {};
  const body = { keputusan: review.keputusan, catatan: review.catatan };
  if (review.keputusan === 'disetujui') body.jumlah = Number(review.jumlah);
  try {
    page.value.request = await requestsApi.reviewRequest(id.value, body);
    toast.success({ disetujui: 'Pengajuan disetujui. Buka program PKL agar tampil di portal.', ditolak: 'Pengajuan ditolak.' }[review.keputusan]);
    reviewDialog.value = false;
  } catch (error) {
    if (error.details) review.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else review.error = error.message;
  } finally {
    review.saving = false;
  }
}

// Tambah peserta (persetujuan klien 2026-11-20): HRD mendaftarkan pelamar di program yang sudah ditutup, yaitu Terpenuhi
// atau Dibuka dengan batas pendaftaran lewat. Kuota bertambah satu dan program tetap tertutup.
const programClosed = computed(() => request.value?.status === 'terpenuhi' || (request.value?.status === 'dibuka' && request.value?.pendaftaranDitutup));
const addDialog = ref(false);

// HRD melihat laci (2026-12-29): isi berkelompok di RequestDrawer, tombol keputusan di kaki laci supaya selalu terlihat.
const drawerFooter = inject(DRAWER_FOOTER, null);
const staffHasAction = computed(() => ['diajukan', 'disetujui', 'dibuka', 'terpenuhi'].includes(request.value?.status));

// Tutup pendaftaran (alur umum tahap 3): HRD mengakhiri kuota Dibuka sebelum penuh. Dialog menyebut dampaknya, termasuk
// pelamar yang belum diputuskan dan tidak bisa diterima lagi setelah ditutup.
const closeDialog = ref(false);
const closing = reactive({ alasan: '', saving: false, error: '', errors: {} });
function openClose() {
  Object.assign(closing, { alasan: '', saving: false, error: '', errors: {} });
  closeDialog.value = true;
}
async function confirmClose() {
  closing.saving = true;
  closing.error = '';
  closing.errors = {};
  try {
    page.value.request = await requestsApi.closeRequest(id.value, { alasan: closing.alasan });
    toast.success('Pendaftaran ditutup.');
    closeDialog.value = false;
  } catch (error) {
    if (error.details) closing.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else closing.error = error.message;
  } finally {
    closing.saving = false;
  }
}

const publishDialog = ref(false);
const publish = reactive({ batasPendaftaran: '', persyaratan: '', saving: false, error: '', errors: {} });
function openPublish() {
  Object.assign(publish, { batasPendaftaran: request.value.batasPendaftaran ?? '', persyaratan: request.value.persyaratan ?? '', saving: false, error: '', errors: {} });
  publishDialog.value = true;
}
async function confirmPublish() {
  publish.saving = true;
  publish.error = '';
  publish.errors = {};
  try {
    page.value.request = await requestsApi.publishRequest(id.value, { batasPendaftaran: publish.batasPendaftaran, persyaratan: publish.persyaratan });
    toast.success('Program PKL dibuka dan tampil di portal.');
    publishDialog.value = false;
  } catch (error) {
    if (error.details) publish.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else publish.error = error.message;
  } finally {
    publish.saving = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat pengajuan…"
    />
    <section
      v-else-if="page.state !== 'ready'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        :kind="page.state === 'error' ? 'error' : 'empty'"
        :message="page.state === 'missing' ? 'Pengajuan tidak ditemukan.' : 'Pengajuan tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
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
          :to="{ name: 'kebutuhan' }"
          :class="buttonClasses('secondary')"
        >
          Kembali ke daftar pengajuan
        </RouterLink>
      </StateMessage>
    </section>

    <template v-else-if="isStaff">
      <RequestDrawer
        :request="request"
        :trail="trail"
      />
      <Teleport
        :to="drawerFooter ?? 'body'"
        :disabled="!drawerFooter"
      >
        <div
          v-if="staffHasAction"
          class="flex flex-wrap gap-2 border-t border-garis bg-permukaan px-4 py-3 max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-md:*:flex-1 md:px-6"
        >
          <template v-if="request.status === 'diajukan'">
            <BaseButton @click="openReview('disetujui')">
              Setujui
            </BaseButton>
            <BaseButton
              variant="secondary"
              @click="editOpen = true"
            >
              Ubah pengajuan
            </BaseButton>
            <BaseButton
              variant="danger-soft"
              @click="openReview('ditolak')"
            >
              Tolak
            </BaseButton>
          </template>
          <BaseButton
            v-if="request.status === 'disetujui'"
            @click="openPublish"
          >
            Buka program PKL
          </BaseButton>
          <BaseButton
            v-if="programClosed"
            variant="secondary"
            @click="addDialog = true"
          >
            Tambah peserta
          </BaseButton>
          <RouterLink
            v-if="request.status === 'dibuka' && !request.pendaftaranDitutup"
            :to="{ name: 'lowongan-detail', params: { id: request.id } }"
            :class="buttonClasses('secondary')"
          >
            Lihat di portal
          </RouterLink>
          <BaseButton
            v-if="request.status === 'dibuka'"
            variant="danger-soft"
            @click="openClose"
          >
            Tutup pendaftaran
          </BaseButton>
        </div>
      </Teleport>
    </template>

    <template v-else>
      <header class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-3">
          <StatusChip :value="request.status" />
          <DocNumber
            v-if="request.nomor"
            :value="request.nomor"
          />
          <span
            v-else
            class="text-sm text-teks-lembut"
          >Nomor dibuat saat diajukan</span>
        </div>
        <h2 class="text-xl font-semibold md:text-2xl">
          {{ request.jumlah }} peserta PKL, {{ place }}
        </h2>
      </header>

      <InlineAlert
        v-if="request.status === 'perlu_revisi'"
        tone="warn"
        title="Catatan revisi dari HRD"
      >
        <p class="whitespace-pre-line">
          {{ request.reviewNote }}
        </p>
      </InlineAlert>
      <InlineAlert
        v-if="request.closedAt"
        tone="info"
        title="Pendaftaran ditutup HRD"
      >
        <p>{{ request.closer?.name ?? 'HRD' }} menutup pendaftaran pada {{ formatDateTime(request.closedAt) }}, dengan {{ request.terisi }} dari {{ request.jumlah }} peserta diterima.</p>
        <p class="mt-1 whitespace-pre-line">
          Alasan: {{ request.closeReason }}
        </p>
      </InlineAlert>
      <InlineAlert
        v-if="request.pendaftaranDitutup"
        tone="info"
      >
        Batas pendaftaran sudah lewat, jadi program PKL ini tidak lagi tampil di portal.
      </InlineAlert>
      <InlineAlert
        v-if="actionError"
        tone="bahaya"
      >
        {{ actionError }}
      </InlineAlert>

      <section class="flex flex-col gap-5 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
        <h3 class="sr-only">
          Tahap pengajuan
        </h3>
        <StageTrail
          :steps="trail.steps"
          :current="trail.current"
          :stopped="trail.stopped"
          label="Tahap pengajuan kebutuhan"
        />

        <div
          v-if="['draft', 'perlu_revisi', 'dibuka'].includes(request.status)"
          class="flex flex-col gap-2 border-t border-garis pt-4 sm:flex-row sm:flex-wrap"
        >
          <template v-if="['draft', 'perlu_revisi'].includes(request.status)">
            <BaseButton
              :loading="submitting"
              loading-text="Mengajukan…"
              @click="submit"
            >
              Ajukan ke HRD
            </BaseButton>
            <BaseButton
              variant="secondary"
              @click="editOpen = true"
            >
              Ubah pengajuan
            </BaseButton>
            <BaseButton
              v-if="request.status === 'draft' && !request.nomor"
              variant="danger-soft"
              @click="deleteOpen = true"
            >
              Hapus draft
            </BaseButton>
          </template>
          <RouterLink
            v-if="request.status === 'dibuka' && !request.pendaftaranDitutup"
            :to="{ name: 'lowongan-detail', params: { id: request.id } }"
            :class="buttonClasses('secondary')"
          >
            Lihat di portal program PKL
          </RouterLink>
        </div>
      </section>

      <section
        aria-labelledby="judul-isi"
        class="rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      >
        <h3
          id="judul-isi"
          class="mb-4 text-lg font-semibold"
        >
          Isi pengajuan
        </h3>
        <dl class="grid gap-x-6 gap-y-3 text-base sm:grid-cols-[12rem_1fr]">
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Penempatan
          </dt>
          <dd class="text-teks">
            {{ place }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Jenis
          </dt>
          <dd class="text-teks">
            {{ requestTypeLabels[request.jenis] }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Peserta yang dicari
          </dt>
          <dd class="text-teks">
            {{ audienceLabels[request.sasaran] ?? audienceLabels.semua }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Periode PKL
          </dt>
          <dd class="tabular-nums text-teks">
            {{ formatPeriod(request.periodeMulai, request.periodeSelesai) || 'Belum diisi' }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Jurusan
          </dt>
          <dd class="text-teks">
            {{ request.majors.map((m) => m.name).join(', ') || 'Belum dipilih' }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Alasan
          </dt>
          <dd class="max-w-prose whitespace-pre-line text-teks">
            {{ request.alasan || 'Belum diisi' }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Persyaratan
          </dt>
          <dd class="max-w-prose text-teks">
            <ul
              v-if="request.persyaratan"
              class="list-disc pl-5"
            >
              <li
                v-for="p in request.persyaratan.split('\n').filter((l) => l.trim())"
                :key="p"
              >
                {{ p }}
              </li>
            </ul>
            <template v-else>
              Tidak ada
            </template>
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Batas pendaftaran
          </dt>
          <dd class="tabular-nums text-teks">
            {{ request.batasPendaftaran ? formatDateLong(request.batasPendaftaran) : 'Ditetapkan HRD saat membuka program PKL' }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            PIC Divisi
          </dt>
          <dd class="text-teks">
            {{ request.pic.name }}
          </dd>
          <template v-if="request.submittedAt">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Diajukan
            </dt>
            <dd class="tabular-nums text-teks">
              {{ formatDateTime(request.submittedAt) }}
            </dd>
          </template>
          <template v-if="request.reviewer">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Ditinjau
            </dt>
            <dd class="tabular-nums text-teks">
              {{ request.reviewer.name }}, {{ formatDateTime(request.reviewedAt) }}
            </dd>
          </template>
          <template v-if="request.reviewNote && request.status !== 'perlu_revisi'">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Catatan HRD
            </dt>
            <dd class="max-w-prose whitespace-pre-line text-teks">
              {{ request.reviewNote }}
            </dd>
          </template>
        </dl>
      </section>
    </template>

    <BaseDialog
      v-model:open="reviewDialog"
      :title="reviewConfig[review.keputusan].title"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmReview"
      >
        <p class="text-base text-teks">
          <template v-if="review.keputusan === 'disetujui'">
            Setelah disetujui, buka program PKL agar tampil di portal dan bisa didaftari sekolah.
          </template>
          <template v-else>
            Catatan ini tampil untuk PIC Divisi di halaman kebutuhan ini.
          </template>
        </p>
        <InlineAlert
          v-if="review.error"
          tone="bahaya"
        >
          {{ review.error }}
        </InlineAlert>
        <BaseField
          v-if="review.keputusan === 'disetujui'"
          v-slot="field"
          label="Jumlah yang disahkan"
          :hint="`Diajukan ${request?.jumlah} peserta. Boleh dikurangi, tidak bisa melebihi usulan.`"
          :error="review.errors.jumlah"
        >
          <TextInput
            :id="field.id"
            v-model="review.jumlah"
            type="number"
            inputmode="numeric"
            min="1"
            :max="request?.jumlah"
            class="tabular-nums md:w-40"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          :label="reviewConfig[review.keputusan].noteLabel"
          :optional="reviewConfig[review.keputusan].noteOptional"
          :error="review.errors.catatan"
        >
          <TextArea
            :id="field.id"
            v-model="review.catatan"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="reviewDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :variant="reviewConfig[review.keputusan].variant"
            :loading="review.saving"
            loading-text="Menyimpan…"
          >
            {{ reviewConfig[review.keputusan].button }}
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="publishDialog"
      title="Buka program PKL"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmPublish"
      >
        <p class="text-base text-teks">
          Program PKL dengan kuota {{ request?.jumlah }} peserta tampil di portal publik sampai batas pendaftaran. Yang tampil hanya penempatan, jurusan, jumlah, periode, persyaratan, dan batas pendaftaran.
        </p>
        <InlineAlert
          v-if="publish.error"
          tone="bahaya"
        >
          {{ publish.error }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Batas pendaftaran"
          :hint="request?.periodeMulai ? `Paling lambat ${formatDate(request.periodeMulai)}, tanggal mulai PKL.` : ''"
          :error="publish.errors.batasPendaftaran"
        >
          <TextInput
            :id="field.id"
            v-model="publish.batasPendaftaran"
            type="date"
            class="md:w-60"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Persyaratan yang tampil di portal"
          optional
          :error="publish.errors.persyaratan"
        >
          <ListItemsInput
            :id="field.id"
            v-model="publish.persyaratan"
            noun="Persyaratan"
            placeholder="Misalnya Siswa kelas XI atau semester 5"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="publishDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="publish.saving"
            loading-text="Membuka…"
          >
            Buka program PKL
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
    <BaseDialog
      v-model:open="closeDialog"
      title="Tutup pendaftaran"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmClose"
      >
        <p class="text-base text-teks">
          Program PKL tidak lagi tampil di portal dan statusnya menjadi Terpenuhi. Sudah diterima {{ request?.terisi }} dari {{ request?.jumlah }} peserta. Alasan ini tampil untuk PIC Divisi di halaman kebutuhan ini.
        </p>
        <InlineAlert
          v-if="request?.pelamarMenunggu"
          tone="warn"
        >
          {{ request.pelamarMenunggu }} calon peserta PKL belum diputuskan dan tidak bisa diterima lagi setelah pendaftaran ditutup. Putuskan mereka dulu di Pendaftaran instansi atau Pendaftaran mandiri bila masih ada yang ingin diterima.
        </InlineAlert>
        <InlineAlert
          v-if="closing.error"
          tone="bahaya"
        >
          {{ closing.error }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Alasan menutup pendaftaran"
          :error="closing.errors.alasan"
        >
          <TextArea
            :id="field.id"
            v-model="closing.alasan"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="closeDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="danger"
            :loading="closing.saving"
            loading-text="Menutup…"
          >
            Tutup pendaftaran
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
    <BaseDialog
      v-model:open="deleteOpen"
      title="Hapus draft pengajuan"
    >
      <div class="flex flex-col gap-4">
        <p class="text-base text-teks">
          Draft ini dihapus dari daftar kebutuhan dan tidak bisa dikembalikan.
        </p>
        <InlineAlert
          v-if="deleteError"
          tone="bahaya"
        >
          {{ deleteError }}
        </InlineAlert>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="deleteOpen = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="danger"
            :loading="deleting"
            loading-text="Menghapus…"
            @click="confirmDelete"
          >
            Hapus draft
          </BaseButton>
        </div>
      </div>
    </BaseDialog>
    <AddApplicantDialog
      v-if="isStaff && request"
      v-model:open="addDialog"
      :request="request"
      @saved="load"
    />
    <RequestFormDialog
      v-if="isDivisi || isStaff"
      v-model:open="editOpen"
      :request-id="id"
      @saved="load"
    />
  </div>
</template>
