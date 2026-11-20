<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, reactive, ref, useId, watch } from 'vue';
import { createRequest, getRequest, submitRequest, updateRequest } from '../../api/requests';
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

// Formulir ajukan/ubah kebutuhan Divisi. HRD memakai formulir yang sama untuk merevisi pengajuan berstatus Diajukan
// (2026-11-20, menggantikan Minta revisi): divisinya dari pengajuan, workshop bebas dipilih, dan tombolnya Simpan revisi. `saved` dipancarkan setiap kali pengajuan tersimpan, juga saat draft
// tersimpan tetapi pengajuan ke HRD ditolak karena belum lengkap, supaya halaman pemanggil memuat ulang datanya.
// Divisi dan workshop terisi dari akun PIC (kelak dari data karyawan DBIS). Jurusan dipilih dari daftar atau diketik
// baru; jurusan baru dikirim sebagai `majorNames` dan langsung masuk daftar jurusan di server.
const props = defineProps({ requestId: { type: Number, default: null } });
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['saved']);

const auth = useAuthStore();
const toast = useToastStore();
const isStaff = auth.hasRole('admin', 'hrd');
const editable = isStaff ? ['diajukan'] : ['draft', 'perlu_revisi'];
// Divisi dan workshop yang ditulis di kepala bagian: milik akun PIC, atau milik pengajuan bila HRD merevisi.
const unit = ref({ division: null, workshop: null });
const formId = useId();
const dialog = ref(null);

const currentId = ref(null);
const page = ref({ state: 'loading', message: '' });
const workshops = ref([]);
const majors = ref([]);
const reviewNote = ref('');

// Pilihan pendek di tombol pilih, keterangannya satu baris di bawah sesuai pilihan aktif (2026-11-12: formulir muat
// tanpa digulir).
const jenisOptions = [
  { value: 'rutin', label: 'Rutin', hint: 'Berulang. PIC diingatkan sebulan sebelum peserta selesai.' },
  { value: 'tambahan', label: 'Tambahan', hint: 'Sekali waktu, tanpa pengingat.' },
];
const audienceOptions = [
  { value: 'semua', label: 'SMK/SMA dan mahasiswa', short: 'Semua', hint: 'Sekolah, kampus, serta siswa dan mahasiswa yang mendaftar sendiri.' },
  { value: 'sekolah', label: 'SMK/SMA sederajat', short: 'SMK/SMA', hint: 'Siswa SMK/SMA, didaftarkan sekolahnya atau mendaftar sendiri.' },
  { value: 'mahasiswa', label: 'Mahasiswa', short: 'Mahasiswa', hint: 'Mahasiswa mendaftar sendiri, atau didaftarkan kampusnya.' },
];
const hintOf = (options, value) => options.find((o) => o.value === value)?.hint ?? '';
const blank = () => ({
  workshopId: null, jenis: 'rutin', sasaran: 'semua', jumlah: '1', periodeMulai: '', periodeSelesai: '', majors: [], alasan: '', persyaratan: '', batasPendaftaran: '',
});
const form = reactive(blank());
const snapshot = ref('');
const dirty = computed(() => page.value.state === 'ready' && JSON.stringify(form) !== snapshot.value);

const errors = ref({});
useErrorReset(errors, () => ({ ...form, majorIds: form.majors }));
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
    const request = currentId.value ? await getRequest(currentId.value) : null;
    unit.value = isStaff ? { division: request?.division ?? null, workshop: null } : { division: auth.user.division, workshop: auth.user.workshop };
    const [ws, mj] = await Promise.all([
      listWorkshops({ divisionId: unit.value.division?.id }),
      listMajors(),
    ]);
    workshops.value = ws.items.map((w) => ({ value: w.id, label: w.name }));
    majors.value = mj.items.map((m) => ({ id: m.id, name: m.name }));
    // Akun yang terikat workshop hanya mengajukan untuk workshopnya (aturan akses 2026-11-14); server juga memaksanya.
    // Akun tanpa workshop memilih sendiri, termasuk Semua workshop.
    if (!currentId.value && unit.value.workshop) form.workshopId = unit.value.workshop.id;
    if (request) {
      if (!editable.includes(request.status)) {
        page.value = {
          state: 'locked',
          message: isStaff ? 'Hanya pengajuan berstatus Diajukan yang bisa direvisi HRD.' : 'Pengajuan ini sudah diproses HRD dan tidak bisa diubah lagi.',
        };
        return;
      }
      reviewNote.value = request.status === 'perlu_revisi' ? request.reviewNote : '';
      Object.assign(form, {
        workshopId: request.workshopId, jenis: request.jenis, sasaran: request.sasaran, jumlah: String(request.jumlah),
        periodeMulai: request.periodeMulai ?? '', periodeSelesai: request.periodeSelesai ?? '',
        majors: request.majors.map((m) => ({ id: m.id, name: m.name })), alasan: request.alasan ?? '', persyaratan: request.persyaratan ?? '',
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
  majorIds: 'f-jurusan', majorNames: 'f-jurusan', alasan: 'f-alasan', persyaratan: 'f-persyaratan', batasPendaftaran: 'f-batas',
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
  batasPendaftaran: form.batasPendaftaran || null,
});

// "Ajukan ke HRD" menyimpan dulu, lalu mengajukan. Jika pengajuan ditolak karena belum lengkap, draft tetap tersimpan.
async function save(andSubmit) {
  errors.value = {};
  formError.value = '';
  // Syarat pengajuan dicek sebelum menyimpan apa pun (audit 2026-11-19): form kosong yang langsung diajukan dulu tersimpan
  // sebagai draft kosong. Sama dengan pemeriksaan server saat mengajukan; draft biasa tetap boleh belum lengkap.
  if (andSubmit || isStaff) {
    const missing = {
      ...(form.periodeMulai ? {} : { periodeMulai: 'Isi tanggal mulai.' }),
      ...(form.periodeSelesai ? {} : { periodeSelesai: 'Isi tanggal selesai.' }),
      ...(String(form.alasan ?? '').trim() ? {} : { alasan: 'Tulis alasan kebutuhan.' }),
      ...(form.majors.length ? {} : { majorIds: 'Pilih minimal satu jurusan.' }),
    };
    if (Object.keys(missing).length) {
      errors.value = missing;
      return;
    }
  }
  saving.value = andSubmit || isStaff ? 'submit' : 'draft';
  let persisted = false;
  try {
    if (currentId.value) await updateRequest(currentId.value, payload());
    else currentId.value = (await createRequest(payload())).id;
    persisted = true;
    snapshot.value = JSON.stringify(form);
    if (isStaff) {
      toast.success('Revisi pengajuan disimpan. PIC Divisi diberi tahu.');
    } else if (andSubmit) {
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
    :title="isStaff ? 'Revisi pengajuan kebutuhan' : requestId ? 'Ubah pengajuan kebutuhan' : 'Ajukan kebutuhan PKL'"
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
              Divisi <span class="font-medium text-teks">{{ unit.division?.name }}</span>{{ unit.workshop ? ', workshop ' : '' }}<span
                v-if="unit.workshop"
                class="font-medium text-teks"
              >{{ unit.workshop.name }}</span>{{ isStaff ? '. Perubahan tercatat di riwayat dan PIC Divisi diberi tahu.' : ', sesuai akun Anda.' }}
            </p>
          </div>
          <BaseField
            v-if="!unit.workshop"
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
            label="Jurusan utama"
            hint="Ditonjolkan di lowongan; jurusan lain tetap bisa mendaftar. Pilih dari daftar, atau ketik jurusan baru."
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
          v-if="!isStaff"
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
          :class="isStaff ? 'max-md:col-span-2' : ''"
          :loading="saving === 'submit'"
          :disabled="Boolean(saving)"
          :loading-text="isStaff ? 'Menyimpan…' : 'Mengajukan…'"
        >
          {{ isStaff ? 'Simpan revisi' : 'Ajukan ke HRD' }}
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
