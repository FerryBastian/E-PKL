<script setup>
import { computed, reactive, ref, useId, watch } from 'vue';
import { addApplicantByHrd } from '../../api/requests';
import { listMajors } from '../../api/references';
import { listSchools } from '../../api/schools';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import FileField from '../../components/FileField.vue';
import FilterCombobox from '../../components/FilterCombobox.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SelectInput from '../../components/SelectInput.vue';
import TextInput from '../../components/TextInput.vue';
import { useErrorReset } from '../../lib/use-error-reset';
import { useToastStore } from '../../stores/toast';

// HRD mendaftarkan satu pelamar di program yang sudah ditutup (persetujuan klien 2026-11-20). Program tetap tertutup dan
// tidak tampil di portal; kuotanya bertambah satu untuk pelamar ini, lalu pelamar menempuh tahapan biasa (interview,
// diterima, data diri, pembekalan) dan tampil sama seperti pelamar lain.
const props = defineProps({ request: { type: Object, required: true } });
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['saved']);
const toast = useToastStore();
const formId = useId();

const blank = () => ({ nama: '', schoolId: null, majorId: null, nisnNim: '', email: '', phone: '', suratFileId: null });
const form = reactive(blank());
const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const saving = ref(false);
const schools = ref([]);
const schoolsLoading = ref(false);
const majors = ref([]);

async function searchSchools(search = '') {
  schoolsLoading.value = true;
  try {
    schools.value = (await listSchools({ search: search || undefined, limit: 20, sort: 'name' })).items
      .map((s) => ({ value: s.id, label: s.name, hint: s.city ?? '' }));
  } catch {
    schools.value = [];
  } finally {
    schoolsLoading.value = false;
  }
}
watch(open, async (value) => {
  if (!value) return;
  Object.assign(form, blank());
  errors.value = {};
  formError.value = '';
  const [majorList] = await Promise.all([listMajors().catch(() => ({ items: [] })), searchSchools()]);
  majors.value = majorList.items;
}, { immediate: true });

// Semua jurusan boleh, jurusan utama program di kelompok teratas (sama dengan pendaftaran sekolah).
const majorOptions = computed(() => {
  const main = props.request.majors ?? [];
  const mainIds = new Set(main.map((m) => m.id));
  const toOption = (m) => ({ value: m.id, label: m.name });
  if (!main.length) return majors.value.map(toOption);
  return [
    { group: 'Jurusan utama program ini', options: main.map(toOption) },
    { group: 'Jurusan lain', options: majors.value.filter((m) => !mainIds.has(m.id)).map(toOption) },
  ];
});

const fieldIds = { nama: 't-nama', schoolId: 't-sekolah', majorId: 't-jurusan', nisnNim: 't-nisn', email: 't-email', phone: 't-hp', suratFileId: 't-surat' };
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: fieldIds[field] ?? 't-nama', message })));

async function submit() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    await addApplicantByHrd(props.request.id, { ...form });
    toast.success(`${form.nama} didaftarkan. Kuota program menjadi ${props.request.jumlah + 1} peserta.`);
    open.value = false;
    emit('saved');
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseDialog
    v-model:open="open"
    size="lg"
    title="Tambah peserta"
    :dirty="Boolean(form.nama || form.schoolId || form.email)"
  >
    <form
      :id="formId"
      class="flex flex-col gap-5"
      novalidate
      @submit.prevent="submit"
    >
      <p class="text-base text-teks">
        Program ini tetap tertutup dan tidak tampil di portal. Kuotanya bertambah satu, dari {{ request.jumlah }} menjadi {{ request.jumlah + 1 }}, khusus untuk pelamar ini. Setelah didaftarkan, pelamar menempuh interview, penerimaan, data diri, dan pembekalan seperti pelamar lain.
      </p>
      <ErrorSummary :errors="summary" />
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>
      <div class="grid gap-4 md:grid-cols-2">
        <BaseField
          id="t-nama"
          v-slot="field"
          label="Nama lengkap"
          :error="errors.nama"
        >
          <TextInput
            :id="field.id"
            v-model="form.nama"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          id="t-sekolah"
          v-slot="field"
          label="Sekolah atau kampus"
          hint="Belum terdaftar? Tambahkan dulu di menu Sekolah dan MOU."
          :error="errors.schoolId"
        >
          <FilterCombobox
            :id="field.id"
            v-model="form.schoolId"
            :options="schools"
            noun="sekolah atau kampus"
            :all-option="false"
            :loading="schoolsLoading"
            placeholder="Ketik nama sekolah atau kampus"
            :invalid="field.invalid"
            :described-by="field.describedBy"
            @search="searchSchools"
          />
        </BaseField>
        <BaseField
          id="t-jurusan"
          v-slot="field"
          label="Jurusan"
          :error="errors.majorId"
        >
          <SelectInput
            :id="field.id"
            v-model="form.majorId"
            :options="majorOptions"
            placeholder="Pilih jurusan"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          id="t-nisn"
          v-slot="field"
          label="NISN atau NIM"
          :error="errors.nisnNim"
        >
          <TextInput
            :id="field.id"
            v-model="form.nisnNim"
            inputmode="numeric"
            autocomplete="off"
            class="font-mono"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          id="t-email"
          v-slot="field"
          label="Email pelamar"
          hint="Tautan cek status dan tautan data diri dikirim ke email ini."
          :error="errors.email"
        >
          <TextInput
            :id="field.id"
            v-model="form.email"
            type="email"
            inputmode="email"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          id="t-hp"
          v-slot="field"
          label="Nomor HP atau WhatsApp"
          :error="errors.phone"
        >
          <TextInput
            :id="field.id"
            v-model="form.phone"
            type="tel"
            inputmode="tel"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </div>
      <div id="t-surat">
        <FileField
          v-model="form.suratFileId"
          label="Surat pengajuan dari sekolah atau kampus"
          category="surat_pengajuan"
          :error="errors.suratFileId"
        />
      </div>
    </form>
    <template #footer>
      <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <BaseButton
          variant="text"
          class="max-md:hidden"
          @click="open = false"
        >
          Batal
        </BaseButton>
        <BaseButton
          type="submit"
          :form="formId"
          :loading="saving"
          loading-text="Mendaftarkan…"
        >
          Daftarkan pelamar
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
