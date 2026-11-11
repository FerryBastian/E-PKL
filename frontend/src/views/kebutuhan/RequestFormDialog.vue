<script setup>
import { computed, reactive, ref, useId, watch } from 'vue';
import { createRequest, getRequest, submitRequest, updateRequest } from '../../api/requests';
import { listMajors, listWorkshops } from '../../api/references';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import MultiCombobox from '../../components/MultiCombobox.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Formulir ajukan/ubah kebutuhan Divisi. `saved` dipancarkan setiap kali pengajuan tersimpan, juga saat draft
// tersimpan tetapi pengajuan ke HRD ditolak karena belum lengkap, supaya halaman pemanggil memuat ulang datanya.
// Divisi dan workshop terisi dari akun PIC (kelak dari data karyawan DBIS). Jurusan dipilih dari daftar atau diketik
// baru; jurusan baru dikirim sebagai `majorNames` dan langsung masuk daftar jurusan di server.
const props = defineProps({ requestId: { type: Number, default: null } });
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['saved']);

const auth = useAuthStore();
const toast = useToastStore();
const formId = useId();
const dialog = ref(null);

const currentId = ref(null);
const page = ref({ state: 'loading', message: '' });
const workshops = ref([]);
const majors = ref([]);
const reviewNote = ref('');

const audienceOptions = [
  { value: 'semua', label: 'SMK/SMA dan mahasiswa', hint: 'Sekolah, kampus, dan mahasiswa yang melamar sendiri bisa mendaftar.' },
  { value: 'sekolah', label: 'SMK/SMA sederajat', hint: 'Hanya sekolah yang mendaftarkan siswanya.' },
  { value: 'mahasiswa', label: 'Mahasiswa', hint: 'Mahasiswa aktif melamar sendiri, atau kampus mendaftarkan mahasiswanya.' },
];
const blank = () => ({
  workshopId: null, jenis: 'rutin', sasaran: 'semua', jumlah: '1', periodeMulai: '', periodeSelesai: '', majors: [], alasan: '', persyaratan: '', tugas: '', kompetensi: '', batasPendaftaran: '',
});
const form = reactive(blank());
const snapshot = ref('');
const dirty = computed(() => page.value.state === 'ready' && JSON.stringify(form) !== snapshot.value);

const errors = ref({});
const formError = ref('');
const saving = ref(null);

async function load() {
  currentId.value = props.requestId;
  errors.value = {};
  formError.value = '';
  reviewNote.value = '';
  Object.assign(form, blank());
  page.value = { state: 'loading', message: '' };
  try {
    const [ws, mj] = await Promise.all([
      listWorkshops({ divisionId: auth.user.division?.id }),
      listMajors(),
    ]);
    workshops.value = ws.items.map((w) => ({ value: w.id, label: w.name }));
    majors.value = mj.items.map((m) => ({ id: m.id, name: m.name }));
    // Pengajuan baru langsung memakai workshop PIC bila workshop itu masih aktif di divisinya.
    const ownWorkshop = auth.user.workshop?.id;
    if (!currentId.value && workshops.value.some((w) => w.value === ownWorkshop)) form.workshopId = ownWorkshop;
    if (currentId.value) {
      const request = await getRequest(currentId.value);
      if (!['draft', 'perlu_revisi'].includes(request.status)) {
        page.value = { state: 'locked', message: 'Pengajuan ini sudah diproses HRD dan tidak bisa diubah lagi.' };
        return;
      }
      reviewNote.value = request.status === 'perlu_revisi' ? request.reviewNote : '';
      Object.assign(form, {
        workshopId: request.workshopId, jenis: request.jenis, sasaran: request.sasaran, jumlah: String(request.jumlah),
        periodeMulai: request.periodeMulai ?? '', periodeSelesai: request.periodeSelesai ?? '',
        majors: request.majors.map((m) => ({ id: m.id, name: m.name })), alasan: request.alasan ?? '', persyaratan: request.persyaratan ?? '',
        tugas: request.tugas ?? '', kompetensi: request.kompetensi ?? '',
        batasPendaftaran: request.batasPendaftaran ?? '',
      });
    }
    snapshot.value = JSON.stringify(form);
    page.value = { state: 'ready', message: '' };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', message: error.message };
  }
}
watch(open, (value) => { if (value) load(); }, { immediate: true });

const fieldIds = {
  workshopId: 'f-workshop', jenis: 'f-jenis-rutin', sasaran: 'f-sasaran-semua', jumlah: 'f-jumlah', periodeMulai: 'f-mulai', periodeSelesai: 'f-selesai',
  majorIds: 'f-jurusan', majorNames: 'f-jurusan', alasan: 'f-alasan', persyaratan: 'f-persyaratan', tugas: 'f-tugas', kompetensi: 'f-kompetensi', batasPendaftaran: 'f-batas',
};
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: fieldIds[field] ?? 'f-jumlah', message })));

const payload = () => ({
  workshopId: form.workshopId || null,
  jenis: form.jenis,
  sasaran: form.sasaran,
  jumlah: Number(form.jumlah),
  periodeMulai: form.periodeMulai || null,
  periodeSelesai: form.periodeSelesai || null,
  majorIds: form.majors.filter((m) => m.id).map((m) => m.id),
  majorNames: form.majors.filter((m) => !m.id).map((m) => m.name),
  alasan: form.alasan,
  persyaratan: form.persyaratan,
  tugas: form.tugas,
  kompetensi: form.kompetensi,
  batasPendaftaran: form.batasPendaftaran || null,
});

// "Ajukan ke HRD" menyimpan dulu, lalu mengajukan. Jika pengajuan ditolak karena belum lengkap, draft tetap tersimpan.
async function save(andSubmit) {
  errors.value = {};
  formError.value = '';
  saving.value = andSubmit ? 'submit' : 'draft';
  let persisted = false;
  try {
    if (currentId.value) await updateRequest(currentId.value, payload());
    else currentId.value = (await createRequest(payload())).id;
    persisted = true;
    snapshot.value = JSON.stringify(form);
    if (andSubmit) {
      const submitted = await submitRequest(currentId.value);
      toast.success(`Pengajuan ${submitted.nomor} dikirim ke HRD.`);
    } else {
      toast.success('Draft pengajuan disimpan.');
    }
    open.value = false;
  } catch (error) {
    // Galat per nama jurusan baru (majorNames.0, …) ditampilkan di isian jurusan.
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field.startsWith('majorNames') ? 'majorNames' : d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = null;
    if (persisted) emit('saved', currentId.value);
  }
}
</script>

<template>
  <BaseDialog
    ref="dialog"
    v-model:open="open"
    size="lg"
    :dirty="dirty"
    :title="requestId ? 'Ubah pengajuan kebutuhan' : 'Ajukan kebutuhan PKL'"
  >
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat formulir pengajuan…"
    />
    <StateMessage
      v-else-if="page.state !== 'ready'"
      :kind="page.state === 'error' ? 'error' : 'empty'"
      :message="page.state === 'missing' ? 'Pengajuan tidak ditemukan.' : page.state === 'locked' ? page.message : 'Formulir tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
    >
      <BaseButton
        v-if="page.state === 'error'"
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>

    <form
      v-else
      :id="formId"
      class="flex flex-col gap-8"
      novalidate
      @submit.prevent="save(true)"
    >
      <InlineAlert
        v-if="reviewNote"
        tone="warn"
        title="Catatan revisi dari HRD"
      >
        <p class="whitespace-pre-line">
          {{ reviewNote }}
        </p>
      </InlineAlert>
      <ErrorSummary :errors="summary" />
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>

      <!-- Mulai 1024px kedua bagian berdampingan supaya formulir terlihat utuh tanpa digulir. -->
      <div class="grid gap-8 lg:grid-cols-2">
        <section class="flex flex-col gap-4">
          <div>
            <h3 class="text-lg font-semibold">
              Penempatan
            </h3>
            <p class="text-base text-teks-lembut">
              Divisi <span class="font-medium text-teks">{{ auth.user.division?.name }}</span>, sesuai akun Anda.
            </p>
          </div>
          <BaseField
            id="f-workshop"
            v-slot="field"
            label="Workshop"
            optional
            :hint="auth.user.workshop && !requestId
              ? `Terisi ${auth.user.workshop.name} sesuai akun Anda. Ganti bila kebutuhan ini untuk workshop lain, atau pilih Semua workshop.`
              : 'Pilih Semua workshop jika peserta bisa ditempatkan di workshop mana pun di divisi ini.'"
            :error="errors.workshopId"
          >
            <SelectInput
              :id="field.id"
              v-model="form.workshopId"
              :options="[{ value: null, label: 'Semua workshop' }, ...workshops]"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <fieldset class="flex flex-col gap-1">
            <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
              Jenis kebutuhan
            </legend>
            <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
              <input
                id="f-jenis-rutin"
                v-model="form.jenis"
                type="radio"
                value="rutin"
                class="mt-1 size-4 accent-tautan"
              >
              <span>Rutin <span class="block text-sm text-teks-lembut">Kebutuhan berulang. PIC diingatkan sebulan sebelum peserta selesai agar pengganti direkrut tepat waktu.</span></span>
            </label>
            <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
              <input
                v-model="form.jenis"
                type="radio"
                value="tambahan"
                class="mt-1 size-4 accent-tautan"
              >
              <span>Tambahan <span class="block text-sm text-teks-lembut">Kebutuhan sekali waktu, tanpa pengingat.</span></span>
            </label>
          </fieldset>
          <!-- Sasaran kuota (2026-11-11): menentukan siapa yang bisa melamar di portal. -->
          <fieldset class="flex flex-col gap-1">
            <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
              Peserta yang dicari
            </legend>
            <label
              v-for="o in audienceOptions"
              :key="o.value"
              class="flex min-h-11 items-start gap-3 py-2 text-base text-teks"
            >
              <input
                :id="`f-sasaran-${o.value}`"
                v-model="form.sasaran"
                type="radio"
                :value="o.value"
                class="mt-1 size-4 accent-tautan"
              >
              <span>{{ o.label }} <span class="block text-sm text-teks-lembut">{{ o.hint }}</span></span>
            </label>
          </fieldset>
          <BaseField
            id="f-jumlah"
            v-slot="field"
            label="Jumlah peserta"
            :error="errors.jumlah"
          >
            <TextInput
              :id="field.id"
              v-model="form.jumlah"
              type="number"
              inputmode="numeric"
              min="1"
              class="tabular-nums md:w-40"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <div class="grid gap-4 md:grid-cols-2">
            <BaseField
              id="f-mulai"
              v-slot="field"
              label="Tanggal mulai PKL"
              :error="errors.periodeMulai"
            >
              <TextInput
                :id="field.id"
                v-model="form.periodeMulai"
                type="date"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              id="f-selesai"
              v-slot="field"
              label="Tanggal selesai PKL"
              :error="errors.periodeSelesai"
            >
              <TextInput
                :id="field.id"
                v-model="form.periodeSelesai"
                type="date"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
        </section>

        <section class="flex flex-col gap-4 border-t border-garis pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <h3 class="text-lg font-semibold">
            Isi lowongan
          </h3>
          <BaseField
            id="f-jurusan"
            v-slot="field"
            label="Jurusan yang dibutuhkan"
            hint="Pilih dari daftar atau ketik nama jurusan. Jurusan yang belum ada langsung ditambahkan ke daftar jurusan."
            :error="errors.majorIds || errors.majorNames"
          >
            <MultiCombobox
              :id="field.id"
              v-model="form.majors"
              :options="majors"
              noun="jurusan"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            id="f-alasan"
            v-slot="field"
            label="Alasan kebutuhan"
            hint="Hanya dibaca HRD, tidak tampil di portal publik."
            :error="errors.alasan"
          >
            <TextArea
              :id="field.id"
              v-model="form.alasan"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            id="f-persyaratan"
            v-slot="field"
            label="Persyaratan peserta"
            optional
            hint="Tampil di portal kuota, misalnya kelas, keterampilan, atau dokumen yang perlu disiapkan."
            :error="errors.persyaratan"
          >
            <TextArea
              :id="field.id"
              v-model="form.persyaratan"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <!-- Isi lowongan untuk pelamar (2026-11-11): tugas wajib sebelum diajukan, kompetensi opsional. -->
          <BaseField
            id="f-tugas"
            v-slot="field"
            label="Tugas selama PKL"
            hint="Satu tugas per baris, misalnya Membantu operator merakit komponen. Tampil di portal lowongan dan wajib diisi sebelum diajukan."
            :error="errors.tugas"
          >
            <TextArea
              :id="field.id"
              v-model="form.tugas"
              :rows="4"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            id="f-kompetensi"
            v-slot="field"
            label="Yang akan dipelajari"
            optional
            hint="Satu keterampilan per baris, misalnya Membaca gambar kerja. Tampil di portal lowongan."
            :error="errors.kompetensi"
          >
            <TextArea
              :id="field.id"
              v-model="form.kompetensi"
              :rows="3"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            id="f-batas"
            v-slot="field"
            label="Usulan batas pendaftaran"
            optional
            hint="HRD menetapkan batas akhirnya saat membuka kuota."
            :error="errors.batasPendaftaran"
          >
            <TextInput
              :id="field.id"
              v-model="form.batasPendaftaran"
              type="date"
              class="md:w-60"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </section>
      </div>
    </form>

    <template
      v-if="page.state === 'ready'"
      #footer
    >
      <div class="grid grid-cols-2 gap-3 md:flex md:justify-end">
        <BaseButton
          variant="text"
          class="max-md:hidden"
          @click="dialog.requestClose()"
        >
          Batal
        </BaseButton>
        <BaseButton
          variant="secondary"
          :loading="saving === 'draft'"
          :disabled="Boolean(saving)"
          loading-text="Menyimpan…"
          @click="save(false)"
        >
          Simpan draft
        </BaseButton>
        <BaseButton
          type="submit"
          :form="formId"
          :loading="saving === 'submit'"
          :disabled="Boolean(saving)"
          loading-text="Mengajukan…"
        >
          Ajukan ke HRD
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
