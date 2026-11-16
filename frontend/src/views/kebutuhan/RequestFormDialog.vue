<script setup>
import { computed, reactive, ref, useId, watch } from 'vue';
import { createRequest, getRequest, listRequests, submitRequest, updateRequest } from '../../api/requests';
import { listMajors, listWorkshops } from '../../api/references';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListItemsInput from '../../components/ListItemsInput.vue';
import MultiCombobox from '../../components/MultiCombobox.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { segmentedGroup, segmentedItem } from '../../components/button-classes';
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
// Pengajuan Divisi yang sudah pernah dibuat, sumber Salin dari pengajuan sebelumnya (2026-11-12).
const previous = ref([]);

// Pilihan pendek di tombol pilih, keterangannya satu baris di bawah sesuai pilihan aktif (2026-11-12: formulir muat
// tanpa digulir).
const jenisOptions = [
  { value: 'rutin', label: 'Rutin', hint: 'Berulang. PIC diingatkan sebulan sebelum peserta selesai.' },
  { value: 'tambahan', label: 'Tambahan', hint: 'Sekali waktu, tanpa pengingat.' },
];
const audienceOptions = [
  { value: 'semua', label: 'SMK/SMA dan mahasiswa', short: 'Semua', hint: 'Sekolah, kampus, dan mahasiswa mandiri bisa mendaftar.' },
  { value: 'sekolah', label: 'SMK/SMA sederajat', short: 'SMK/SMA', hint: 'Hanya sekolah yang mendaftarkan siswanya.' },
  { value: 'mahasiswa', label: 'Mahasiswa', short: 'Mahasiswa', hint: 'Mahasiswa mendaftar sendiri, atau didaftarkan kampusnya.' },
];
const hintOf = (options, value) => options.find((o) => o.value === value)?.hint ?? '';
const blank = () => ({
  workshopId: null, jenis: 'rutin', sasaran: 'semua', jumlah: '1', periodeMulai: '', periodeSelesai: '', majors: [], alasan: '', persyaratan: '', tugas: '', kompetensi: '', batasPendaftaran: '',
});
const form = reactive(blank());
const snapshot = ref('');
const dirty = computed(() => page.value.state === 'ready' && JSON.stringify(form) !== snapshot.value);

// Salin tugas dan yang dipelajari dari pengajuan terakhir workshop yang sama (atau divisi, bila tanpa workshop) yang
// sudah berisi tugas. Hanya ditawarkan selama kedua isian masih kosong, supaya ketikan tidak tertimpa.
const copySource = computed(() => {
  if (form.tugas.trim() || form.kompetensi.trim()) return null;
  const candidates = previous.value
    .filter((r) => r.id !== currentId.value && r.tugas?.trim() && (r.workshopId ?? null) === (form.workshopId ?? null))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return candidates[0] ?? null;
});
function copyPrevious() {
  const source = copySource.value;
  if (!source) return;
  form.tugas = source.tugas ?? '';
  form.kompetensi = source.kompetensi ?? '';
  toast.success(`Tugas dan yang dipelajari disalin dari ${source.nomor}. Periksa lagi sebelum mengajukan.`);
}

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
    const [ws, mj, past] = await Promise.all([
      listWorkshops({ divisionId: auth.user.division?.id }),
      listMajors(),
      listRequests({ limit: 50 }).catch(() => ({ items: [] })),
    ]);
    previous.value = past.items;
    workshops.value = ws.items.map((w) => ({ value: w.id, label: w.name }));
    majors.value = mj.items.map((m) => ({ id: m.id, name: m.name }));
    // Akun yang terikat workshop hanya mengajukan untuk workshopnya (aturan akses 2026-11-14); server juga memaksanya.
    // Akun tanpa workshop memilih sendiri, termasuk Semua workshop.
    if (!currentId.value && auth.user.workshop) form.workshopId = auth.user.workshop.id;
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

      <!-- Mulai 1024px kedua bagian berdampingan supaya formulir terlihat utuh tanpa digulir (DESIGN.md bagian 4). Kiri:
           penempatan dan kebutuhan untuk HRD; kanan: isi program PKL yang tampil di portal (ditata ulang 2026-11-12). -->
      <div class="grid gap-8 lg:grid-cols-2">
        <section class="flex flex-col gap-4">
          <div>
            <h3 class="text-lg font-semibold">
              Penempatan dan kebutuhan
            </h3>
            <p class="text-sm text-teks-lembut">
              Divisi <span class="font-medium text-teks">{{ auth.user.division?.name }}</span>{{ auth.user.workshop ? ', workshop ' : '' }}<span
                v-if="auth.user.workshop"
                class="font-medium text-teks"
              >{{ auth.user.workshop.name }}</span>, sesuai akun Anda.
            </p>
          </div>
          <BaseField
            v-if="!auth.user.workshop"
            id="f-workshop"
            v-slot="field"
            label="Workshop"
            optional
            hint="Pilih Semua workshop bila bisa ditempatkan di mana saja."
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
          <fieldset aria-describedby="f-jenis-hint">
            <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
              Jenis kebutuhan
            </legend>
            <div :class="[segmentedGroup, 'w-full']">
              <label
                v-for="o in jenisOptions"
                :key="o.value"
                :class="[segmentedItem(form.jenis === o.value), 'flex-1 cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tautan']"
              >
                <input
                  :id="`f-jenis-${o.value}`"
                  v-model="form.jenis"
                  type="radio"
                  name="f-jenis"
                  :value="o.value"
                  class="sr-only"
                >
                {{ o.label }}
              </label>
            </div>
            <p
              id="f-jenis-hint"
              class="mt-1.5 text-sm text-teks-lembut"
            >
              {{ hintOf(jenisOptions, form.jenis) }}
            </p>
          </fieldset>
          <!-- Sasaran kuota (2026-11-11): menentukan siapa yang bisa melamar di portal. -->
          <fieldset aria-describedby="f-sasaran-hint">
            <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
              Peserta yang dicari
            </legend>
            <div :class="[segmentedGroup, 'w-full']">
              <label
                v-for="o in audienceOptions"
                :key="o.value"
                :title="o.label"
                :class="[segmentedItem(form.sasaran === o.value, { dense: true }), 'flex-1 cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tautan']"
              >
                <input
                  :id="`f-sasaran-${o.value}`"
                  v-model="form.sasaran"
                  type="radio"
                  name="f-sasaran"
                  :value="o.value"
                  :aria-label="o.label"
                  class="sr-only"
                >
                <span aria-hidden="true">{{ o.short }}</span>
              </label>
            </div>
            <p
              id="f-sasaran-hint"
              class="mt-1.5 text-sm text-teks-lembut"
            >
              {{ hintOf(audienceOptions, form.sasaran) }}
            </p>
          </fieldset>
          <div class="grid gap-4 md:grid-cols-2">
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
                class="tabular-nums"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              id="f-batas"
              v-slot="field"
              label="Usulan batas daftar"
              optional
              :error="errors.batasPendaftaran"
            >
              <TextInput
                :id="field.id"
                v-model="form.batasPendaftaran"
                type="date"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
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
          <BaseField
            id="f-alasan"
            v-slot="field"
            label="Alasan kebutuhan"
            hint="Hanya dibaca HRD, tidak tampil di portal."
            :error="errors.alasan"
          >
            <TextArea
              :id="field.id"
              v-model="form.alasan"
              :rows="2"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </section>

        <section class="flex flex-col gap-4 border-t border-garis pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <h3 class="text-lg font-semibold">
            Isi program PKL
          </h3>
          <BaseField
            id="f-jurusan"
            v-slot="field"
            label="Jurusan yang dibutuhkan"
            hint="Pilih dari daftar, atau ketik jurusan baru."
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
            id="f-persyaratan"
            v-slot="field"
            label="Persyaratan peserta"
            optional
            :error="errors.persyaratan"
          >
            <ListItemsInput
              :id="field.id"
              v-model="form.persyaratan"
              noun="Persyaratan"
              placeholder="Misalnya Siswa kelas XI atau semester 5"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <!-- Persyaratan, tugas, dan yang dipelajari (2026-11-12): bentuk isian sama, satu kotak per butir. Tugas dan yang
               dipelajari wajib saat diajukan, persyaratan boleh kosong.
               Salin dari pengajuan sebelumnya ada di baris judul Tugas selama kedua isian kosong. -->
          <div class="relative">
            <button
              v-if="copySource"
              type="button"
              class="absolute right-0 top-0 z-10 inline-flex min-h-6 items-center text-sm font-medium text-tautan underline underline-offset-2 hover:no-underline"
              @click="copyPrevious"
            >
              Salin dari {{ copySource.nomor }}
            </button>
            <BaseField
              id="f-tugas"
              v-slot="field"
              label="Tugas selama PKL"
              :error="errors.tugas"
            >
              <ListItemsInput
                :id="field.id"
                v-model="form.tugas"
                noun="Tugas"
                placeholder="Misalnya Membantu operator merakit komponen"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
          <BaseField
            id="f-kompetensi"
            v-slot="field"
            label="Yang akan dipelajari"
            :error="errors.kompetensi"
          >
            <ListItemsInput
              :id="field.id"
              v-model="form.kompetensi"
              noun="Keterampilan"
              placeholder="Misalnya Membaca gambar kerja"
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
