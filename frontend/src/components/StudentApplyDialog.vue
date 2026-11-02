<script setup>
import { computed, reactive, ref, useId, watch } from 'vue';
import { myProfile } from '../api/my';
import { applyAsStudent, publicSchools } from '../api/public';
import { formatDateLong, formatPeriod } from '../lib/format';
import { useToastStore } from '../stores/toast';
import BaseButton from './BaseButton.vue';
import BaseDialog from './BaseDialog.vue';
import BaseField from './BaseField.vue';
import ErrorSummary from './ErrorSummary.vue';
import InlineAlert from './InlineAlert.vue';
import LocalFileField from './LocalFileField.vue';
import SelectInput from './SelectInput.vue';
import StateMessage from './StateMessage.vue';
import TextInput from './TextInput.vue';

// Daftar mandiri untuk siswa yang sudah masuk, tanpa pindah halaman. Data diisi dari pengajuan terakhir
// (GET /my/profile) dan email dikunci ke email akun supaya pengajuan baru tertaut ke akun yang sama.
// Pengunjung tanpa akun tetap memakai halaman /daftar/:id.
const props = defineProps({ quota: { type: Object, default: null } });
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['submitted']);

const toast = useToastStore();
const formId = useId();
const dialog = ref(null);
const load = ref({ state: 'loading', schools: [] });
const form = reactive({ schoolId: null, nama: '', majorId: null, nisnNim: '', email: '', phone: '', surat: null });
const ids = { schoolId: 'd-sekolah', nama: 'd-nama', majorId: 'd-jurusan', nisnNim: 'd-nisn', email: 'd-email', phone: 'd-hp', surat: 'd-surat', requestId: 'd-jurusan' };
const editing = ref(false);
const editedByUser = ref(false);
const errors = ref({});
const formError = ref('');
const saving = ref(false);

const majors = computed(() => props.quota?.majors.map((m) => ({ value: m.id, label: m.name })) ?? []);
const schoolName = computed(() => load.value.schools.find((s) => s.value === form.schoolId)?.label ?? '');
const place = computed(() => (props.quota ? [props.quota.division.name, props.quota.workshop?.name].filter(Boolean).join(', ') : ''));
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: ids[field] ?? ids.nama, message })));
const dirty = computed(() => Boolean(form.surat) || editedByUser.value);

let schoolsCache = null;
async function prepare() {
  load.value = { state: 'loading', schools: [] };
  Object.assign(form, { schoolId: null, nama: '', majorId: null, nisnNim: '', email: '', phone: '', surat: null });
  errors.value = {};
  formError.value = '';
  editedByUser.value = false;
  try {
    const [schools, profile] = await Promise.all([schoolsCache ?? publicSchools(), myProfile()]);
    schoolsCache = schools;
    const options = schools.map((s) => ({ value: s.id, label: s.name }));
    const has = (list, value) => list.some((o) => o.value === value);
    Object.assign(form, {
      nama: profile.nama ?? '',
      email: profile.email,
      phone: profile.phone ?? '',
      nisnNim: profile.nisnNim ?? '',
      schoolId: has(options, profile.schoolId) ? profile.schoolId : null,
      majorId: has(majors.value, profile.majorId) ? profile.majorId : null,
    });
    // Ringkasan hanya bila data selain jurusan lengkap; sekolah yang MOU-nya habis harus dipilih ulang.
    editing.value = !(form.nama && form.phone && form.nisnNim && form.schoolId);
    load.value = { state: 'ready', schools: options };
  } catch {
    load.value = { state: 'error', schools: [] };
  }
}
watch(open, (value) => { if (value) prepare(); }, { immediate: true });

// Pesan "surat belum diunggah" hilang begitu file dipilih, supaya tidak terlihat seperti file ditolak.
watch(() => form.surat, (file) => {
  if (file && errors.value.surat) errors.value = Object.fromEntries(Object.entries(errors.value).filter(([field]) => field !== 'surat'));
});

function startEditing() {
  editing.value = true;
  editedByUser.value = true;
}

async function submit() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    const { surat, ...fields } = form;
    const { data } = await applyAsStudent({ ...fields, requestId: props.quota.id }, surat);
    toast.success(`Pengajuan terkirim dengan nomor ${data.noRegistrasiPeserta}. Pantau statusnya di Pengajuan saya.`);
    emit('submitted', data);
    open.value = false;
  } catch (error) {
    if (error.details) {
      errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
      // Galat pada data yang sedang diringkas: buka kembali field-nya supaya bisa diperbaiki.
      if (Object.keys(errors.value).some((field) => !['majorId', 'surat'].includes(field))) editing.value = true;
    } else {
      formError.value = error.message;
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseDialog
    ref="dialog"
    v-model:open="open"
    size="lg"
    :dirty="dirty"
    :title="quota ? `Daftar PKL: ${place}` : 'Daftar PKL'"
  >
    <StateMessage
      v-if="load.state === 'loading'"
      kind="loading"
      message="Memuat data Anda…"
    />
    <StateMessage
      v-else-if="load.state === 'error'"
      kind="error"
      message="Data pendaftaran tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="prepare"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>

    <form
      v-else
      :id="formId"
      class="flex flex-col gap-6"
      novalidate
      @submit.prevent="submit"
    >
      <p
        v-if="quota"
        class="text-base tabular-nums text-teks-lembut"
      >
        Periode {{ formatPeriod(quota.periodeMulai, quota.periodeSelesai) }}. Daftar sampai {{ formatDateLong(quota.batasPendaftaran) }}.
      </p>

      <ErrorSummary :errors="summary" />
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>

      <section class="flex flex-col gap-4">
        <div class="flex items-center justify-between gap-3">
          <h3 class="text-base font-semibold">
            Data diri
          </h3>
          <BaseButton
            v-if="!editing"
            variant="text"
            @click="startEditing"
          >
            Ubah data
          </BaseButton>
        </div>
        <template v-if="!editing">
          <p class="text-sm text-teks-lembut">
            Diisi dari pengajuan terakhir Anda. Periksa lagi sebelum mengirim.
          </p>
          <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[9rem_1fr]">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Nama
            </dt>
            <dd>{{ form.nama }}</dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Asal sekolah
            </dt>
            <dd>{{ schoolName }}</dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              NISN atau NIM
            </dt>
            <dd class="font-mono">
              {{ form.nisnNim }}
            </dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Email
            </dt>
            <dd class="break-all">
              {{ form.email }}
            </dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Nomor HP
            </dt>
            <dd class="tabular-nums">
              {{ form.phone }}
            </dd>
          </dl>
        </template>
        <template v-else>
          <BaseField
            :id="ids.nama"
            v-slot="field"
            label="Nama lengkap"
            hint="Sesuai kartu pelajar atau KTM."
            :error="errors.nama"
          >
            <TextInput
              :id="field.id"
              v-model="form.nama"
              autocomplete="name"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids.schoolId"
            v-slot="field"
            label="Asal sekolah atau kampus"
            hint="Hanya sekolah yang memiliki MOU aktif dengan perusahaan yang bisa dipilih."
            :error="errors.schoolId"
          >
            <SelectInput
              :id="field.id"
              v-model="form.schoolId"
              :options="load.schools"
              placeholder="Pilih sekolah"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids.nisnNim"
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
            :id="ids.email"
            v-slot="field"
            label="Email"
            hint="Email akun E-PKL Anda. Pengajuan ini tampil di Pengajuan saya."
            :error="errors.email"
          >
            <TextInput
              :id="field.id"
              v-model="form.email"
              type="email"
              readonly
              class="read-only:bg-permukaan-2 read-only:text-teks-lembut"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids.phone"
            v-slot="field"
            label="Nomor HP atau WhatsApp"
            :error="errors.phone"
          >
            <TextInput
              :id="field.id"
              v-model="form.phone"
              type="tel"
              inputmode="tel"
              autocomplete="tel"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </template>
        <BaseField
          :id="ids.majorId"
          v-slot="field"
          label="Jurusan"
          :error="errors.majorId"
        >
          <SelectInput
            :id="field.id"
            v-model="form.majorId"
            :options="majors"
            placeholder="Pilih jurusan"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </section>

      <section class="flex flex-col gap-4 border-t border-garis pt-6">
        <h3 class="text-base font-semibold">
          Surat pengajuan
        </h3>
        <LocalFileField
          :id="ids.surat"
          v-model="form.surat"
          label="Surat pengajuan dari sekolah atau kampus"
          :error="errors.surat"
        />
      </section>
    </form>

    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton
          variant="text"
          class="max-md:hidden"
          @click="dialog.requestClose()"
        >
          Batal
        </BaseButton>
        <BaseButton
          type="submit"
          :form="formId"
          :disabled="load.state !== 'ready'"
          :loading="saving"
          loading-text="Mengirim…"
          class="max-md:w-full"
        >
          Kirim pengajuan
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
