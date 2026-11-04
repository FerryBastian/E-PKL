<script setup>
import { computed, onMounted, reactive, ref, useId } from 'vue';
import Download from '@carbon/icons/es/download/16';
import { downloadFile } from '../api/files';
import { getMyMou, submitMyMou } from '../api/my';
import { formatDate, formatDateTime } from '../lib/format';
import { useToastStore } from '../stores/toast';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';
import BaseField from './BaseField.vue';
import FileField from './FileField.vue';
import InlineAlert from './InlineAlert.vue';
import StateMessage from './StateMessage.vue';
import StatusChip from './StatusChip.vue';
import TextInput from './TextInput.vue';

// MOU instansi di halaman Identitas instansi (keputusan pengguna 2026-11-02): instansi mengunggah MOU yang sudah
// ditandatangani beserta nomor dan masa berlakunya, lalu HRD memvalidasi atau menolak dengan alasan. Selama satu MOU
// menunggu pemeriksaan, form unggah disembunyikan; setelah ditolak, form tampil lagi untuk unggah ulang.
const toast = useToastStore();
const formId = useId();
const state = ref({ status: 'loading', items: [], mouAktif: false, menunggu: false });

async function load() {
  state.value = { ...state.value, status: 'loading' };
  try {
    state.value = { status: 'ready', ...(await getMyMou()) };
  } catch {
    state.value = { ...state.value, status: 'error' };
  }
}
onMounted(load);

const latest = computed(() => state.value.items[0] ?? null);
const pending = computed(() => state.value.items.find((m) => m.status === 'draft' && m.fromInstitution));
const active = computed(() => state.value.items.find((m) => m.status === 'aktif'));
const rejected = computed(() => (latest.value?.status === 'ditolak' ? latest.value : null));
// MOU aktif tidak perlu diunggah ulang; formnya disembunyikan di balik tombol untuk perpanjangan.
const formOpen = ref(false);
const showForm = computed(() => !state.value.menunggu && (!state.value.mouAktif || formOpen.value));
const chipValue = (m) => (m.status === 'draft' ? 'menunggu_validasi' : m.status);

const form = reactive({ fileId: null, nomor: '', tanggalMulai: '', tanggalBerakhir: '' });
const errors = ref({});
const formError = ref('');
const saving = ref(false);
async function submit() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    await submitMyMou({ ...form, nomor: form.nomor.trim() });
    toast.success('MOU dikirim ke HRD. Anda menerima email setelah HRD memeriksanya.');
    Object.assign(form, { fileId: null, nomor: '', tanggalMulai: '', tanggalBerakhir: '' });
    formOpen.value = false;
    await load();
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}

const downloading = ref(null);
const downloadError = ref('');
async function download(file) {
  downloadError.value = '';
  downloading.value = file.id;
  try {
    await downloadFile(file.id, file.originalName);
  } catch (error) {
    downloadError.value = error.message;
  } finally {
    downloading.value = null;
  }
}
</script>

<template>
  <section
    aria-labelledby="judul-mou-instansi"
    class="flex flex-col rounded-lg border border-garis bg-permukaan"
  >
    <div class="flex flex-col gap-1 border-b border-garis px-5 py-4 md:px-8">
      <h2
        id="judul-mou-instansi"
        class="text-lg font-semibold"
      >
        MOU dengan perusahaan
      </h2>
      <p class="text-sm text-teks-lembut">
        Siswa bisa didaftarkan kapan saja. Peserta baru bisa diterima setelah MOU instansi ini divalidasi HRD.
      </p>
    </div>

    <StateMessage
      v-if="state.status === 'loading'"
      kind="loading"
      message="Memuat MOU…"
    />
    <StateMessage
      v-else-if="state.status === 'error'"
      kind="error"
      message="Data MOU tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>

    <div
      v-else
      class="flex flex-col gap-5 px-5 py-5 md:px-8 md:py-6"
    >
      <InlineAlert
        v-if="pending"
        tone="warn"
        title="Menunggu pemeriksaan HRD"
      >
        MOU nomor <span class="font-mono">{{ pending.nomor }}</span> ({{ formatDate(pending.tanggalMulai) }} sampai {{ formatDate(pending.tanggalBerakhir) }})
        sedang diperiksa. Anda menerima email setelah HRD memvalidasi atau menolaknya.
      </InlineAlert>
      <InlineAlert
        v-else-if="rejected"
        tone="bahaya"
        title="MOU ditolak HRD"
      >
        <p class="whitespace-pre-line">
          {{ rejected.reviewNote }}
        </p>
        <p class="mt-1">
          Perbaiki dokumen atau isiannya, lalu unggah ulang di bawah.
        </p>
      </InlineAlert>
      <InlineAlert
        v-else-if="state.mouAktif && active"
        tone="sukses"
        title="MOU aktif"
      >
        Berlaku sampai {{ formatDate(active.tanggalBerakhir) }}. Siswa yang lolos seleksi bisa langsung diterima sebagai peserta.
      </InlineAlert>
      <InlineAlert
        v-else-if="!state.items.length"
        tone="info"
        title="Belum ada MOU"
      >
        Unggah MOU yang sudah ditandatangani kedua pihak. Bila instansi Anda belum punya MOU dengan perusahaan, hubungi HRD untuk memulai prosesnya.
      </InlineAlert>

      <BaseButton
        v-if="state.mouAktif && !state.menunggu && !formOpen"
        variant="secondary"
        class="self-start"
        @click="formOpen = true"
      >
        Unggah MOU perpanjangan
      </BaseButton>

      <form
        v-if="showForm"
        :id="formId"
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="submit"
      >
        <h3 class="text-base font-semibold">
          {{ rejected ? 'Unggah ulang MOU' : 'Unggah MOU' }}
        </h3>
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>
        <FileField
          v-model="form.fileId"
          label="File MOU yang sudah ditandatangani"
          category="mou"
          :error="errors.fileId"
        />
        <BaseField
          v-slot="field"
          label="Nomor MOU"
          hint="Tulis persis seperti di dokumen."
          :error="errors.nomor"
        >
          <TextInput
            :id="field.id"
            v-model="form.nomor"
            class="font-mono"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="grid gap-4 sm:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Berlaku mulai"
            :error="errors.tanggalMulai"
          >
            <TextInput
              :id="field.id"
              v-model="form.tanggalMulai"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Berlaku sampai"
            :error="errors.tanggalBerakhir"
          >
            <TextInput
              :id="field.id"
              v-model="form.tanggalBerakhir"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <BaseButton
            v-if="state.mouAktif"
            variant="text"
            @click="formOpen = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="saving"
            loading-text="Mengirim…"
          >
            Kirim ke HRD
          </BaseButton>
        </div>
      </form>

      <div
        v-if="state.items.length"
        class="flex flex-col gap-2 border-t border-garis pt-5"
      >
        <h3 class="text-base font-semibold">
          Riwayat MOU
        </h3>
        <InlineAlert
          v-if="downloadError"
          tone="bahaya"
        >
          {{ downloadError }}
        </InlineAlert>
        <ul class="divide-y divide-garis">
          <li
            v-for="m in state.items"
            :key="m.id"
            class="flex flex-col gap-1 py-3"
          >
            <span class="flex flex-wrap items-center gap-2">
              <StatusChip :value="chipValue(m)" />
              <span class="font-mono text-sm text-teks">{{ m.nomor || 'Tanpa nomor' }}</span>
            </span>
            <span
              v-if="m.tanggalMulai && m.tanggalBerakhir"
              class="text-sm tabular-nums text-teks"
            >{{ formatDate(m.tanggalMulai) }} sampai {{ formatDate(m.tanggalBerakhir) }}</span>
            <span class="text-sm text-teks-lembut">
              {{ m.fromInstitution ? `Diunggah ${m.pengunggah ?? 'instansi'}` : 'Diunggah HRD' }}, {{ formatDateTime(m.createdAt) }}<template v-if="m.pemeriksa && m.status !== 'draft'">. {{ m.status === 'ditolak' ? 'Ditolak' : 'Divalidasi' }} {{ m.pemeriksa }}</template>
            </span>
            <span
              v-if="m.status === 'ditolak' && m.reviewNote && m !== rejected"
              class="text-sm text-teks-lembut"
            >Alasan: {{ m.reviewNote }}</span>
            <button
              v-if="m.file"
              type="button"
              class="inline-flex min-h-11 items-center gap-1.5 self-start text-left text-sm text-tautan underline-offset-2 hover:underline"
              :disabled="downloading === m.file.id"
              @click="download(m.file)"
            >
              <AppIcon :icon="Download" />
              {{ downloading === m.file.id ? 'Mengunduh…' : m.file.originalName }}
            </button>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
