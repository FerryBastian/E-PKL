<script setup>
import { useErrorReset } from '../lib/use-error-reset';
import { computed, reactive, ref, useId, watch } from 'vue';
import { applyAsStudent, getStudentProfile } from '../api/students';
import BaseButton from './BaseButton.vue';
import BaseDialog from './BaseDialog.vue';
import BaseField from './BaseField.vue';
import ErrorSummary from './ErrorSummary.vue';
import FileField from './FileField.vue';
import InlineAlert from './InlineAlert.vue';
import StateMessage from './StateMessage.vue';
import TextArea from './TextArea.vue';
import TextInput from './TextInput.vue';
import { buttonClasses } from './button-classes';
import { formatPeriod } from '../lib/format';
import { gradeLabels, internshipTypeLabels, levelLabels } from '../lib/status';
import { LOCK_ERRORS } from '../lib/student-lock';
import { useAuthStore } from '../stores/auth';
import { useToastStore } from '../stores/toast';

// Pendaftaran mandiri ke satu program PKL. Data diri dan instansi diambil dari profil.
// - Mahasiswa (2026-11-11): CV dan KTM dari profil; yang diisi di sini surat pengantar kampus (wajib), jenis magang,
//   periode yang diinginkan, dan motivasi singkat.
// - Siswa SMK/SMA (2026-11-17): cukup motivasi singkat (opsional); periodenya mengikuti program PKL.
const props = defineProps({ quota: { type: Object, required: true } });
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['saved']);

const toast = useToastStore();
const auth = useAuthStore();
const formId = useId();
const dialog = ref(null);
const profile = ref({ state: 'loading', data: null });
const types = Object.entries(internshipTypeLabels).map(([value, label]) => ({ value, label }));

const blank = () => ({
  suratPengantarFileId: null, jenisMagang: null, periodeMulai: props.quota.periodeMulai ?? '', periodeSelesai: props.quota.periodeSelesai ?? '', motivasi: '',
});
const form = reactive(blank());
const snapshot = ref('');
const dirty = computed(() => profile.value.state === 'ready' && JSON.stringify(form) !== snapshot.value);
const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const saving = ref(false);

async function load() {
  Object.assign(form, blank());
  snapshot.value = JSON.stringify(form);
  errors.value = {};
  formError.value = '';
  profile.value = { state: 'loading', data: null };
  try {
    profile.value = { state: 'ready', data: await getStudentProfile() };
  } catch {
    profile.value = { state: 'error', data: null };
  }
}
watch(open, (value) => { if (value) load(); }, { immediate: true });

const ready = computed(() => profile.value.state === 'ready' && profile.value.data?.lengkap);
// Sebelum profil dimuat, kategori diambil dari sesi supaya judul dialog langsung tepat.
const siswa = computed(() => (profile.value.data?.kategori ?? auth.user?.kategoriPelamar) === 'siswa');
const ids = { suratPengantarFileId: 'l-surat', jenisMagang: 'l-jenis', periodeMulai: 'l-mulai', periodeSelesai: 'l-selesai', motivasi: 'l-motivasi', requestId: 'l-surat', majorId: 'l-surat' };
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: ids[field] ?? 'l-surat', message })));

async function submit() {
  errors.value = {};
  formError.value = '';
  if (!siswa.value && (!form.suratPengantarFileId || !form.jenisMagang)) {
    errors.value = {
      ...(!form.suratPengantarFileId ? { suratPengantarFileId: 'Unggah surat pengantar dari kampus.' } : {}),
      ...(!form.jenisMagang ? { jenisMagang: 'Pilih jenis magang.' } : {}),
    };
    return;
  }
  saving.value = true;
  try {
    const item = await applyAsStudent(siswa.value ? { requestId: props.quota.id, motivasi: form.motivasi } : { requestId: props.quota.id, ...form });
    toast.success(`${siswa.value ? 'Pendaftaran' : 'Lamaran'} ${item.noRegistrasi} terkirim. Pantau statusnya di Lamaran saya.`);
    snapshot.value = JSON.stringify(form);
    open.value = false;
    // Profil memuat lamaranAktif yang mengunci lowongan lain; dimuat ulang supaya kunci langsung berlaku.
    await auth.reloadProfile().catch(() => {});
    emit('saved', item);
  } catch (error) {
    if (LOCK_ERRORS.includes(error.code)) auth.reloadProfile().catch(() => {});
    // Galat kuota (jurusan, sasaran, lamaran ganda) tampil di atas formulir karena bukan isian di dialog ini.
    const inForm = (error.details ?? []).filter((d) => ['suratPengantarFileId', 'jenisMagang', 'periodeMulai', 'periodeSelesai', 'motivasi'].includes(d.field));
    if (inForm.length) errors.value = Object.fromEntries(inForm.map((d) => [d.field, d.message]));
    const rest = (error.details ?? []).filter((d) => !inForm.includes(d));
    formError.value = rest.length ? rest.map((d) => d.message).join(' ') : inForm.length ? '' : error.message;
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
    :title="siswa ? 'Daftar PKL' : 'Lamar magang'"
  >
    <StateMessage
      v-if="profile.state === 'loading'"
      kind="loading"
      message="Memuat profil Anda…"
    />
    <StateMessage
      v-else-if="profile.state === 'error'"
      kind="error"
      message="Profil tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <StateMessage
      v-else-if="!ready"
      kind="empty"
      :message="siswa ? 'Lengkapi profil Anda dulu, termasuk nomor telepon sekolah, lalu kembali ke program PKL ini.' : 'Lengkapi profil mahasiswa Anda dulu, termasuk CV, KTM, dan nomor telepon kampus, lalu kembali ke program PKL ini.'"
    >
      <RouterLink
        :to="{ name: 'profil-mahasiswa', query: { redirect: `/cari-lowongan/${quota.id}?daftar=1` } }"
        :class="buttonClasses('primary')"
      >
        Lengkapi profil
      </RouterLink>
    </StateMessage>

    <form
      v-else
      :id="formId"
      class="flex flex-col gap-6"
      novalidate
      @submit.prevent="submit"
    >
      <ErrorSummary :errors="summary" />
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>

      <section
        class="flex flex-col gap-2 rounded-md bg-permukaan-2 p-4"
        aria-labelledby="l-dari-profil"
      >
        <h3
          id="l-dari-profil"
          class="text-sm font-semibold"
        >
          Dari profil Anda
        </h3>
        <p class="text-base text-teks">
          {{ profile.data.nama }}, {{ siswa ? 'NISN' : 'NIM' }} <span class="font-mono">{{ profile.data.nim }}</span>
        </p>
        <p
          v-if="siswa"
          class="text-sm text-teks-lembut"
        >
          {{ profile.data.major.name }}, kelas {{ gradeLabels[profile.data.kelas] }}, {{ profile.data.school.name }}. Guru pembimbing {{ profile.data.guruPembimbing }}.
        </p>
        <p
          v-else
          class="text-sm text-teks-lembut"
        >
          {{ profile.data.major.name }} {{ levelLabels[profile.data.jenjang] }}, semester {{ profile.data.semester }}, {{ profile.data.school.name }}
        </p>
        <p class="text-sm text-teks-lembut">
          <template v-if="siswa">
            Sekolah dikabari lewat {{ profile.data.teleponInstansi }} bila Anda diterima.
          </template>
          <template v-else>
            CV, KTM{{ profile.data.transkrip ? ', transkrip' : '' }}{{ profile.data.portofolioUrl ? ', portofolio' : '' }} ikut terkirim.
          </template>
          <RouterLink
            :to="{ name: 'profil-mahasiswa', query: { redirect: `/cari-lowongan/${quota.id}?daftar=1` } }"
            class="font-medium text-tautan underline-offset-2 hover:underline"
          >Ubah profil</RouterLink>
        </p>
      </section>

      <p
        v-if="siswa"
        class="text-sm text-teks-lembut"
      >
        Periode PKL {{ formatPeriod(quota.periodeMulai, quota.periodeSelesai) }}. HRD menetapkan tanggalnya saat menerima.
      </p>
      <template v-else>
        <FileField
          :id="ids.suratPengantarFileId"
          v-model="form.suratPengantarFileId"
          label="Surat pengantar dari kampus"
          category="surat_pengajuan"
          :error="errors.suratPengantarFileId"
        />

        <fieldset
          :id="ids.jenisMagang"
          tabindex="-1"
          class="flex flex-col gap-1"
          :aria-describedby="errors.jenisMagang ? 'galat-jenis-magang' : undefined"
        >
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Jenis magang
          </legend>
          <label
            v-for="t in types"
            :key="t.value"
            class="flex min-h-11 items-center gap-3 py-1 text-base text-teks"
          >
            <input
              v-model="form.jenisMagang"
              type="radio"
              name="jenis-magang"
              :value="t.value"
              class="size-4 accent-tautan"
            >
            {{ t.label }}
          </label>
          <p
            v-if="errors.jenisMagang"
            id="galat-jenis-magang"
            class="text-sm text-bahaya"
          >
            {{ errors.jenisMagang }}
          </p>
        </fieldset>

        <div class="flex flex-col gap-2">
          <p class="text-sm text-teks-lembut">
            Periode program PKL {{ formatPeriod(quota.periodeMulai, quota.periodeSelesai) }}. Isi periode magang yang Anda butuhkan; HRD menetapkan tanggal akhirnya saat menerima.
          </p>
          <div class="grid gap-4 md:grid-cols-2">
            <BaseField
              :id="ids.periodeMulai"
              v-slot="field"
              label="Mulai magang"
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
              :id="ids.periodeSelesai"
              v-slot="field"
              label="Selesai magang"
              :error="errors.periodeSelesai"
            >
              <TextInput
                :id="field.id"
                v-model="form.periodeSelesai"
                type="date"
                :min="form.periodeMulai || undefined"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
        </div>
      </template>

      <BaseField
        :id="ids.motivasi"
        v-slot="field"
        label="Motivasi singkat"
        optional
        hint="Apa yang ingin Anda pelajari di divisi ini."
        :error="errors.motivasi"
      >
        <TextArea
          :id="field.id"
          v-model="form.motivasi"
          :rows="3"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
    </form>

    <template
      v-if="ready"
      #footer
    >
      <div class="flex items-center justify-end gap-3">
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
          :loading="saving"
          :loading-text="siswa ? 'Mengirim pendaftaran…' : 'Mengirim lamaran…'"
        >
          {{ siswa ? 'Kirim pendaftaran' : 'Kirim lamaran' }}
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
