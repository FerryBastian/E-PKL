<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import View from '@carbon/icons/es/view/16';
import * as schoolsApi from '../../api/schools';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import DocNumber from '../../components/DocNumber.vue';
import FileField from '../../components/FileField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import InstitutionAccountsSection from '../../components/InstitutionAccountsSection.vue';
import SchoolForm from '../../components/SchoolForm.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate, formatDateTime } from '../../lib/format';
import { schoolTypeLabels } from '../../lib/status';
import { useFilePreviewStore } from '../../stores/file-preview';
import { useToastStore } from '../../stores/toast';

const route = useRoute();
const router = useRouter();
const toast = useToastStore();
const schoolId = computed(() => Number(route.params.id));
// Akun instansi dan permintaan bergabung (2026-11-13): HRD memutuskan bila instansi belum punya akun yang disetujui.
const loadAccounts = () => schoolsApi.listSchoolAccounts(schoolId.value);
const decideAccount = (id, approve) => schoolsApi.decideSchoolAccount(schoolId.value, id, approve);

const page = ref({ state: 'loading', school: null, mous: [], proposals: [] });
async function load() {
  page.value = { ...page.value, state: 'loading' };
  try {
    const [school, mous, proposals] = await Promise.all([
      schoolsApi.getSchool(schoolId.value),
      schoolsApi.listSchoolMou(schoolId.value),
      schoolsApi.listProposals({ schoolId: schoolId.value, limit: 50 }),
    ]);
    page.value = { state: 'ready', school, mous, proposals: proposals.items };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', school: null, mous: [], proposals: [] };
  }
}
watch(schoolId, load, { immediate: true });

const actionError = ref('');
const summaryNote = computed(() => {
  const mou = page.value.school?.mou;
  if (!mou) return '';
  if (mou.state === 'aktif' || mou.state === 'akan_berakhir') return `Berlaku sampai ${formatDate(mou.tanggalBerakhir)}. Pendaftaran dari sekolah ini diterima.`;
  if (mou.state === 'belum_berlaku') return `MOU berlaku mulai ${formatDate(mou.tanggalMulai)}. Sampai tanggal itu pendaftaran dari sekolah ini ditolak.`;
  if (mou.state === 'draft') return 'Ada MOU yang belum divalidasi. Pendaftaran dari sekolah ini ditolak sampai MOU divalidasi.';
  if (mou.state === 'menunggu_validasi') return 'Instansi mengunggah MOU yang menunggu pemeriksaan Anda. Cocokkan dokumen dengan nomor dan masa berlakunya, lalu validasi atau tolak.';
  if (mou.state === 'kedaluwarsa') return `MOU terakhir berakhir ${formatDate(mou.tanggalBerakhir)}. Pendaftaran dari sekolah ini ditolak.`;
  return 'Belum ada MOU. Pendaftaran dari sekolah ini ditolak sampai MOU diunggah dan divalidasi.';
});

// Dialog unggah atau lengkapi MOU (hanya untuk MOU draft).
const mouDialog = ref(false);
const mouForm = reactive({ id: null, fileId: null, file: null, nomor: '', tanggalMulai: '', tanggalBerakhir: '' });
const mouErrors = ref({});
const mouFormError = ref('');
const savingMou = ref(false);

function openMou(mou = null) {
  Object.assign(mouForm, {
    id: mou?.id ?? null, fileId: mou?.fileId ?? null, file: mou?.file ?? null,
    nomor: mou?.nomor ?? '', tanggalMulai: mou?.tanggalMulai ?? '', tanggalBerakhir: mou?.tanggalBerakhir ?? '',
  });
  mouErrors.value = {};
  mouFormError.value = '';
  mouDialog.value = true;
}

async function saveMou() {
  mouErrors.value = {};
  mouFormError.value = '';
  savingMou.value = true;
  const body = {
    fileId: mouForm.fileId, nomor: mouForm.nomor || null, tanggalMulai: mouForm.tanggalMulai || null, tanggalBerakhir: mouForm.tanggalBerakhir || null,
  };
  try {
    if (mouForm.id) await schoolsApi.updateMou(mouForm.id, body);
    else await schoolsApi.createMou(schoolId.value, body);
    toast.success(mouForm.id ? 'Data MOU disimpan.' : 'MOU diunggah sebagai draft. Lengkapi data lalu validasi.');
    mouDialog.value = false;
    await load();
  } catch (error) {
    if (error.details) mouErrors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else mouFormError.value = error.message;
  } finally {
    savingMou.value = false;
  }
}

const validating = ref(null);
async function validate(mou) {
  actionError.value = '';
  validating.value = mou.id;
  try {
    const result = await schoolsApi.validateMou(mou.id);
    toast.success(result.status === 'aktif' ? 'MOU divalidasi dan aktif.' : 'MOU divalidasi. Masa berlakunya sudah lewat, jadi tercatat Kedaluwarsa.');
    await load();
  } catch (error) {
    actionError.value = error.details ? `${error.message} ${error.details.map((d) => d.message).join(' ')}` : error.message;
  } finally {
    validating.value = null;
  }
}

// MOU unggahan instansi yang tidak sesuai ditolak dengan alasan; instansi menerima alasannya lewat email dan akunnya.
const rejectDialog = ref(false);
const rejecting = reactive({ mou: null, alasan: '', saving: false, error: '' });
function openReject(mou) {
  Object.assign(rejecting, { mou, alasan: '', saving: false, error: '' });
  rejectDialog.value = true;
}
async function confirmReject() {
  rejecting.saving = true;
  rejecting.error = '';
  try {
    await schoolsApi.rejectMou(rejecting.mou.id, rejecting.alasan.trim());
    toast.success('MOU ditolak. Instansi diberi tahu alasannya.');
    rejectDialog.value = false;
    await load();
  } catch (error) {
    rejecting.error = error.details?.find((d) => d.field === 'alasan')?.message ?? error.message;
  } finally {
    rejecting.saving = false;
  }
}

const archiveDialog = ref(false);
const archiving = reactive({ mou: null, alasan: '', saving: false, error: '' });
function openArchive(mou) {
  Object.assign(archiving, { mou, alasan: '', saving: false, error: '' });
  archiveDialog.value = true;
}
async function confirmArchive() {
  archiving.saving = true;
  archiving.error = '';
  try {
    await schoolsApi.archiveMou(archiving.mou.id, archiving.alasan || null);
    toast.success('MOU diarsipkan.');
    archiveDialog.value = false;
    await load();
  } catch (error) {
    archiving.error = error.message;
  } finally {
    archiving.saving = false;
  }
}

const files = useFilePreviewStore();

async function saveSchool(form) {
  await schoolsApi.updateSchool(schoolId.value, form);
  toast.success('Data sekolah disimpan.');
  await load();
}

const deleteDialog = ref(false);
const deleting = reactive({ saving: false, error: '' });
async function confirmDelete() {
  deleting.saving = true;
  deleting.error = '';
  try {
    await schoolsApi.deleteSchool(schoolId.value);
    toast.success(`${page.value.school.name} dihapus dari daftar sekolah.`);
    router.replace({ name: 'sekolah' });
  } catch (error) {
    deleting.error = error.message;
    deleting.saving = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading' && !page.school"
      kind="loading"
      message="Memuat data sekolah…"
    />
    <section
      v-else-if="page.state === 'missing'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        kind="empty"
        message="Sekolah tidak ditemukan. Mungkin sudah dihapus dari daftar."
      >
        <RouterLink
          :to="{ name: 'sekolah' }"
          :class="buttonClasses('secondary')"
        >
          Kembali ke daftar sekolah
        </RouterLink>
      </StateMessage>
    </section>
    <section
      v-else-if="page.state === 'error'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        kind="error"
        message="Data sekolah tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
    </section>

    <template v-else>
      <header class="flex flex-col gap-2">
        <h2 class="text-xl font-semibold md:text-2xl">
          {{ page.school.name }}
        </h2>
        <p class="text-base text-teks-lembut">
          {{ [schoolTypeLabels[page.school.type], page.school.city, page.school.province, page.school.npsn && `NPSN ${page.school.npsn}`].filter(Boolean).join(', ') }}
        </p>
        <p
          v-if="page.school.selfRegistered"
          class="text-sm text-teks-lembut"
        >
          Didaftarkan sendiri oleh perwakilan instansi lewat akun E-PKL. Periksa datanya sebelum memulai MOU.
        </p>
        <div class="mt-1 flex flex-wrap items-center gap-3">
          <StatusChip :value="page.school.mou.state" />
          <span class="max-w-prose text-base text-teks-lembut">{{ summaryNote }}</span>
        </div>
      </header>

      <InlineAlert
        v-if="actionError"
        tone="bahaya"
      >
        {{ actionError }}
      </InlineAlert>

      <div class="grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div class="@container flex min-w-0 flex-col gap-4 lg:gap-6">
          <section
            aria-labelledby="judul-mou"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-garis px-4 py-3 md:px-6">
              <h3
                id="judul-mou"
                class="text-lg font-semibold"
              >
                MOU
              </h3>
              <BaseButton
                v-if="page.mous.length"
                variant="secondary"
                class="max-sm:w-full"
                @click="openMou()"
              >
                Unggah MOU
              </BaseButton>
            </div>
            <StateMessage
              v-if="!page.mous.length"
              kind="empty"
              message="Belum ada MOU untuk sekolah ini. Unggah file MOU, lengkapi nomor dan masa berlakunya, lalu validasi."
            >
              <BaseButton @click="openMou()">
                Unggah MOU
              </BaseButton>
            </StateMessage>
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="mou in page.mous"
                :key="mou.id"
                class="flex flex-col gap-3 px-4 py-4 md:px-6"
              >
                <div class="flex flex-wrap items-center gap-3">
                  <StatusChip :value="mou.status === 'draft' && mou.fromInstitution ? 'menunggu_validasi' : mou.status" />
                  <DocNumber
                    v-if="mou.nomor"
                    :value="mou.nomor"
                  />
                  <span
                    v-else
                    class="text-sm text-teks-lembut"
                  >Nomor belum diisi</span>
                </div>
                <dl class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                  <dt class="text-teks-lembut">
                    Masa berlaku
                  </dt>
                  <dd class="tabular-nums text-teks">
                    <template v-if="mou.tanggalMulai && mou.tanggalBerakhir">
                      {{ formatDate(mou.tanggalMulai) }} sampai {{ formatDate(mou.tanggalBerakhir) }}
                    </template>
                    <template v-else>
                      Belum diisi
                    </template>
                  </dd>
                  <dt class="text-teks-lembut">
                    File
                  </dt>
                  <dd>
                    <button
                      v-if="mou.file"
                      type="button"
                      class="inline-flex min-h-11 items-center gap-1.5 text-left text-tautan underline-offset-2 hover:underline md:min-h-0"
                      @click="files.openFile(mou.file)"
                    >
                      <AppIcon :icon="View" />
                      {{ mou.file.originalName }}
                    </button>
                    <span
                      v-else
                      class="text-teks"
                    >Belum diunggah</span>
                  </dd>
                  <template v-if="mou.fromInstitution">
                    <dt class="text-teks-lembut">
                      Diunggah
                    </dt>
                    <dd class="tabular-nums text-teks">
                      Instansi, oleh {{ mou.creator?.name ?? 'akun instansi' }}, {{ formatDateTime(mou.createdAt) }}
                    </dd>
                  </template>
                  <template v-if="mou.validator">
                    <dt class="text-teks-lembut">
                      {{ mou.status === 'ditolak' ? 'Ditolak' : 'Divalidasi' }}
                    </dt>
                    <dd class="tabular-nums text-teks">
                      {{ mou.validator.name }}, {{ formatDateTime(mou.validatedAt) }}
                    </dd>
                  </template>
                  <template v-if="mou.status === 'ditolak' && mou.reviewNote">
                    <dt class="text-teks-lembut">
                      Alasan
                    </dt>
                    <dd class="whitespace-pre-line text-teks">
                      {{ mou.reviewNote }}
                    </dd>
                  </template>
                </dl>
                <div
                  v-if="mou.status !== 'arsip' && mou.status !== 'ditolak'"
                  class="flex flex-col gap-2 sm:flex-row"
                >
                  <template v-if="mou.status === 'draft'">
                    <BaseButton
                      :loading="validating === mou.id"
                      loading-text="Memvalidasi…"
                      @click="validate(mou)"
                    >
                      Validasi MOU
                    </BaseButton>
                    <BaseButton
                      variant="secondary"
                      @click="openMou(mou)"
                    >
                      {{ mou.fromInstitution ? 'Betulkan data' : 'Lengkapi data' }}
                    </BaseButton>
                    <BaseButton
                      v-if="mou.fromInstitution"
                      variant="secondary"
                      @click="openReject(mou)"
                    >
                      Tolak
                    </BaseButton>
                  </template>
                  <BaseButton
                    variant="danger-soft"
                    @click="openArchive(mou)"
                  >
                    Arsipkan
                  </BaseButton>
                </div>
              </li>
            </ul>
          </section>

          <section
            aria-labelledby="judul-proposal"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-garis px-4 py-3 md:px-6">
              <h3
                id="judul-proposal"
                class="text-lg font-semibold"
              >
                Proposal MOU
              </h3>
              <RouterLink
                :to="{ name: 'proposal-mou', query: { buat: schoolId } }"
                :class="[buttonClasses('secondary'), 'max-sm:w-full']"
              >
                Buat proposal
              </RouterLink>
            </div>
            <p
              v-if="!page.proposals.length"
              class="px-4 py-4 text-base text-teks-lembut md:px-6"
            >
              Belum ada proposal MOU baru untuk sekolah ini.
            </p>
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="proposal in page.proposals"
                :key="proposal.id"
              >
                <RouterLink
                  :to="{ name: 'proposal-mou-detail', params: { id: proposal.id } }"
                  class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-permukaan-2 md:px-6"
                >
                  <span class="font-medium text-tautan">{{ proposal.judul }}</span>
                  <StatusChip :value="proposal.status" />
                </RouterLink>
              </li>
            </ul>
          </section>
        </div>
        <div class="@container flex min-w-0 flex-col gap-4 lg:gap-6">
          <InstitutionAccountsSection
            :key="schoolId"
            :load="loadAccounts"
            :decide="decideAccount"
            for-staff
          />
          <section
            aria-labelledby="judul-data-sekolah"
            class="rounded-lg border border-garis bg-permukaan p-4 md:p-6"
          >
            <h3
              id="judul-data-sekolah"
              class="mb-4 text-lg font-semibold"
            >
              Data sekolah
            </h3>
            <SchoolForm
              :school="page.school"
              :submit="saveSchool"
              submit-label="Simpan data sekolah"
              variant="secondary"
            />
          </section>

          <section class="flex flex-col gap-3 rounded-lg border border-garis bg-permukaan p-4 md:p-6 @xl:flex-row @xl:items-center @xl:justify-between">
            <p class="max-w-prose text-base text-teks-lembut">
              Menghapus sekolah menyembunyikannya dari daftar. MOU dan riwayatnya tetap tersimpan.
            </p>
            <BaseButton
              variant="danger"
              class="shrink-0"
              @click="deleteDialog = true"
            >
              Hapus sekolah
            </BaseButton>
          </section>
        </div>
      </div>
    </template>

    <BaseDialog
      v-model:open="mouDialog"
      :title="mouForm.id ? 'Lengkapi data MOU' : 'Unggah MOU'"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveMou"
      >
        <InlineAlert
          v-if="mouFormError"
          tone="bahaya"
        >
          {{ mouFormError }}
        </InlineAlert>
        <FileField
          v-model="mouForm.fileId"
          label="File MOU"
          category="mou"
          :current="mouForm.file"
          :error="mouErrors.fileId"
        />
        <BaseField
          v-slot="field"
          label="Nomor MOU"
          :error="mouErrors.nomor"
        >
          <TextInput
            :id="field.id"
            v-model="mouForm.nomor"
            autocomplete="off"
            class="font-mono"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="grid gap-4 md:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Tanggal mulai"
            :error="mouErrors.tanggalMulai"
          >
            <TextInput
              :id="field.id"
              v-model="mouForm.tanggalMulai"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Tanggal berakhir"
            :error="mouErrors.tanggalBerakhir"
          >
            <TextInput
              :id="field.id"
              v-model="mouForm.tanggalBerakhir"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <p class="text-sm text-teks-lembut">
          Data boleh dilengkapi nanti. MOU baru bisa divalidasi setelah file, nomor, dan kedua tanggal terisi.
        </p>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="mouDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="savingMou"
            loading-text="Menyimpan…"
          >
            Simpan sebagai draft
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="rejectDialog"
      title="Tolak MOU dari instansi"
      :dirty="Boolean(rejecting.alasan.trim())"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmReject"
      >
        <p class="text-base text-teks">
          MOU <span class="font-mono">{{ rejecting.mou?.nomor || 'tanpa nomor' }}</span> dikembalikan ke instansi. Alasan Anda dikirim lewat email dan tampil di akun instansi, lalu instansi bisa mengunggah ulang.
        </p>
        <BaseField
          v-slot="field"
          label="Alasan penolakan"
          hint="Sebut yang perlu diperbaiki, misalnya tanda tangan yang belum ada atau masa berlaku yang tidak sesuai dokumen."
          :error="rejecting.error"
        >
          <TextArea
            :id="field.id"
            v-model="rejecting.alasan"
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
            :loading="rejecting.saving"
            loading-text="Menolak…"
          >
            Tolak MOU
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="archiveDialog"
      title="Arsipkan MOU"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmArchive"
      >
        <p class="text-base text-teks">
          MOU <span class="font-mono">{{ archiving.mou?.nomor || 'tanpa nomor' }}</span> tidak lagi dihitung sebagai MOU aktif. Jika ini MOU aktif satu-satunya, pendaftaran dari sekolah ini akan ditolak.
        </p>
        <InlineAlert
          v-if="archiving.error"
          tone="bahaya"
        >
          {{ archiving.error }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Alasan"
          optional
        >
          <TextArea
            :id="field.id"
            v-model="archiving.alasan"
            :rows="3"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="archiveDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="danger"
            :loading="archiving.saving"
            loading-text="Mengarsipkan…"
          >
            Arsipkan MOU
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="deleteDialog"
      title="Hapus sekolah"
    >
      <div class="flex flex-col gap-4">
        <p class="text-base text-teks">
          {{ page.school?.name }} akan disembunyikan dari daftar sekolah dan pilihan formulir. MOU dan riwayatnya tetap tersimpan.
        </p>
        <InlineAlert
          v-if="deleting.error"
          tone="bahaya"
        >
          {{ deleting.error }}
        </InlineAlert>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="deleteDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="danger"
            :loading="deleting.saving"
            loading-text="Menghapus…"
            @click="confirmDelete"
          >
            Hapus sekolah
          </BaseButton>
        </div>
      </div>
    </BaseDialog>
  </div>
</template>
