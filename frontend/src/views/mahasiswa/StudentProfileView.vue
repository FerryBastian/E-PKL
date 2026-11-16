<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { listMajors } from '../../api/references';
import { getStudentProfile, saveStudentProfile, searchCampuses } from '../../api/students';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import FileField from '../../components/FileField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import InstitutionNameInput from '../../components/InstitutionNameInput.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { provinces } from '../../lib/provinces';
import { levelLabels } from '../../lib/status';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Profil mahasiswa yang melamar sendiri (2026-11-11): diisi sekali, dipakai untuk setiap lamaran. CV dan KTM wajib,
// transkrip dan portofolio opsional. Kampus dipilih dari saran (alamatnya ikut) atau diketik manual dengan alamatnya.
const auth = useAuthStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();

const page = ref({ state: 'loading', profile: null });
const majors = ref([]);
const campusTypes = [
  { value: 'universitas', label: 'Universitas' },
  { value: 'politeknik', label: 'Politeknik' },
  { value: 'lainnya', label: 'Institut, sekolah tinggi, atau akademi' },
];
const levels = Object.entries(levelLabels).map(([value, label]) => ({ value, label }));

const form = reactive({
  nama: '', phone: '', nim: '', majorId: null, jenjang: null, semester: '', ipk: '',
  kampusName: '', kampusType: null, address: '', city: '', province: null,
  cvFileId: null, ktmFileId: null, transkripFileId: null, portofolioUrl: '', mahasiswaAktif: false,
});
// Kampus dari saran sumber data: alamat, kota, provinsi, dan jenisnya sudah ada, jadi isian alamat disembunyikan.
const picked = ref(null);
const campusComplete = computed(() => Boolean(picked.value?.address && picked.value?.city && picked.value?.province));

async function load() {
  page.value = { state: 'loading', profile: null };
  try {
    const [profile, majorList] = await Promise.all([getStudentProfile(), listMajors()]);
    majors.value = majorList.items.map((m) => ({ value: m.id, label: m.name })).sort((a, b) => a.label.localeCompare(b.label, 'id'));
    // Profil pertama tidak diisi nama akun Google (sering nama panggilan); mahasiswa menulis nama lengkapnya sendiri.
    form.nama = profile?.nama ?? '';
    if (profile) {
      Object.assign(form, {
        phone: profile.phone, nim: profile.nim, majorId: profile.majorId, jenjang: profile.jenjang, semester: String(profile.semester),
        ipk: profile.ipk === null ? '' : String(profile.ipk), kampusName: profile.school.name, kampusType: profile.school.type,
        address: profile.school.address ?? '', city: profile.school.city ?? '', province: profile.school.province ?? null,
        cvFileId: profile.cvFileId, ktmFileId: profile.ktmFileId, transkripFileId: profile.transkripFileId,
        portofolioUrl: profile.portofolioUrl ?? '', mahasiswaAktif: true,
      });
      picked.value = { ...profile.school, kampusId: profile.school.kampusId };
    }
    page.value = { state: 'ready', profile };
  } catch {
    page.value = { state: 'error', profile: null };
  }
}
onMounted(load);

function onPick(item) {
  picked.value = item;
  if (!item) return;
  Object.assign(form, { kampusType: item.type ?? 'lainnya', address: item.address ?? '', city: item.city ?? '', province: item.province ?? null });
}

const ids = {
  nama: 'm-nama', phone: 'm-hp', 'kampus.name': 'm-kampus', 'kampus.type': 'm-jenis-kampus', 'kampus.address': 'm-alamat', 'kampus.city': 'm-kota',
  'kampus.province': 'm-provinsi', nim: 'm-nim', majorId: 'm-prodi', jenjang: 'm-jenjang', semester: 'm-semester', ipk: 'm-ipk',
  cvFileId: 'm-cv', ktmFileId: 'm-ktm', transkripFileId: 'm-transkrip', portofolioUrl: 'm-portofolio', mahasiswaAktif: 'm-aktif',
};
const labels = {
  nama: 'Nama lengkap', phone: 'Nomor HP', 'kampus.name': 'Nama kampus', 'kampus.type': 'Jenis kampus', 'kampus.address': 'Alamat kampus',
  'kampus.city': 'Kabupaten/kota', 'kampus.province': 'Provinsi', nim: 'NIM', majorId: 'Program studi', jenjang: 'Jenjang', semester: 'Semester',
  ipk: 'IPK', cvFileId: 'CV', ktmFileId: 'KTM', transkripFileId: 'Transkrip nilai', portofolioUrl: 'Portofolio', mahasiswaAktif: 'Pernyataan',
};
const errors = ref({});
const formError = ref('');
const saving = ref(false);
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: ids[field] ?? ids.nama, message: `${labels[field] ?? 'Isian'}: ${message}` })));

const redirectTarget = () => {
  const target = route.query.redirect;
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : { name: 'lamaran-saya' };
};

async function submit() {
  errors.value = {};
  formError.value = '';
  // CV dan KTM wajib sebelum melamar; dicek di sini supaya profil tidak tersimpan setengah jadi.
  const missing = {};
  if (!form.cvFileId) missing.cvFileId = 'Unggah CV.';
  if (!form.ktmFileId) missing.ktmFileId = 'Unggah KTM.';
  if (Object.keys(missing).length) {
    errors.value = missing;
    return;
  }
  saving.value = true;
  const firstTime = !page.value.profile;
  try {
    const profile = await saveStudentProfile({
      nama: form.nama, phone: form.phone, nim: form.nim, majorId: form.majorId, jenjang: form.jenjang, semester: form.semester, ipk: form.ipk,
      kampus: {
        name: form.kampusName, type: form.kampusType ?? '', address: form.address, city: form.city, province: form.province ?? '',
        npsn: '', kampusId: picked.value?.kampusId ?? '',
      },
      cvFileId: form.cvFileId, ktmFileId: form.ktmFileId, transkripFileId: form.transkripFileId, portofolioUrl: form.portofolioUrl,
      mahasiswaAktif: form.mahasiswaAktif,
    });
    await auth.reloadProfile();
    page.value = { state: 'ready', profile };
    toast.success('Profil disimpan.');
    if (firstTime || route.query.redirect) router.replace(redirectTarget());
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-3xl flex-col gap-4 lg:gap-6">
    <p class="max-w-prose text-base text-teks-lembut">
      Profil ini dipakai untuk setiap lamaran Anda. Surat pengantar dari kampus diunggah saat melamar karena ditujukan ke program PKL tertentu.
    </p>
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat profil…"
    />
    <StateMessage
      v-else-if="page.state === 'error'"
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

    <form
      v-else
      class="flex flex-col rounded-lg border border-garis bg-permukaan"
      novalidate
      @submit.prevent="submit"
    >
      <div class="flex flex-col gap-5 p-5 md:p-8">
        <ErrorSummary :errors="summary" />
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>
        <h2 class="text-lg font-semibold">
          Data diri
        </h2>
        <BaseField
          :id="ids.nama"
          v-slot="field"
          label="Nama lengkap"
          hint="Sesuai KTM, bukan nama akun Google. Nama ini dipakai di undangan interview, surat balasan, dan sertifikat."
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
        <div class="grid gap-5 md:grid-cols-2">
          <BaseField
            id="m-email"
            v-slot="field"
            label="Email"
            hint="Email akun Google Anda. Undangan interview dan hasil seleksi dikirim ke sini."
          >
            <TextInput
              :id="field.id"
              :model-value="auth.user.email"
              disabled
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids.phone"
            v-slot="field"
            label="Nomor HP"
            hint="Nomor WhatsApp aktif."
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
        </div>
      </div>

      <div class="flex flex-col gap-5 border-t border-garis p-5 md:p-8">
        <h2 class="text-lg font-semibold">
          Kampus dan studi
        </h2>
        <BaseField
          :id="ids['kampus.name']"
          v-slot="field"
          label="Nama kampus"
          hint="Ketik minimal 3 huruf untuk melihat saran. Nama yang tidak ada di saran tetap bisa dipakai."
          :error="errors['kampus.name']"
        >
          <InstitutionNameInput
            :id="field.id"
            v-model="form.kampusName"
            :search="searchCampuses"
            label="Saran nama kampus"
            :invalid="field.invalid"
            :described-by="field.describedBy"
            @pick="onPick"
          />
        </BaseField>
        <p
          v-if="campusComplete"
          class="-mt-2 text-sm text-teks-lembut"
        >
          {{ [picked.address, picked.city, picked.province].filter(Boolean).join(', ') }}
        </p>
        <template v-else>
          <BaseField
            :id="ids['kampus.type']"
            v-slot="field"
            label="Jenis kampus"
            :error="errors['kampus.type']"
          >
            <SelectInput
              :id="field.id"
              v-model="form.kampusType"
              :options="campusTypes"
              placeholder="Pilih jenis kampus"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids['kampus.address']"
            v-slot="field"
            label="Alamat kampus"
            :error="errors['kampus.address']"
          >
            <TextArea
              :id="field.id"
              v-model="form.address"
              :rows="2"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <div class="grid gap-5 md:grid-cols-2">
            <BaseField
              :id="ids['kampus.city']"
              v-slot="field"
              label="Kabupaten/kota"
              :error="errors['kampus.city']"
            >
              <TextInput
                :id="field.id"
                v-model="form.city"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              :id="ids['kampus.province']"
              v-slot="field"
              label="Provinsi"
              :error="errors['kampus.province']"
            >
              <SelectInput
                :id="field.id"
                v-model="form.province"
                :options="provinces"
                placeholder="Pilih provinsi"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
        </template>
        <div class="grid gap-5 md:grid-cols-2">
          <BaseField
            :id="ids.nim"
            v-slot="field"
            label="NIM"
            :error="errors.nim"
          >
            <TextInput
              :id="field.id"
              v-model="form.nim"
              autocomplete="off"
              class="font-mono"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids.majorId"
            v-slot="field"
            label="Program studi"
            hint="Program PKL hanya bisa dilamar bila program studi Anda termasuk jurusan yang dibuka."
            :error="errors.majorId"
          >
            <SelectInput
              :id="field.id"
              v-model="form.majorId"
              :options="majors"
              placeholder="Pilih program studi"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <div class="grid gap-5 sm:grid-cols-3">
          <BaseField
            :id="ids.jenjang"
            v-slot="field"
            label="Jenjang"
            :error="errors.jenjang"
          >
            <SelectInput
              :id="field.id"
              v-model="form.jenjang"
              :options="levels"
              placeholder="Pilih"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids.semester"
            v-slot="field"
            label="Semester"
            :error="errors.semester"
          >
            <TextInput
              :id="field.id"
              v-model="form.semester"
              type="number"
              inputmode="numeric"
              min="1"
              max="14"
              class="tabular-nums"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids.ipk"
            v-slot="field"
            label="IPK"
            optional
            hint="Contoh 3.45"
            :error="errors.ipk"
          >
            <TextInput
              :id="field.id"
              v-model="form.ipk"
              inputmode="decimal"
              class="tabular-nums"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
      </div>

      <div class="flex flex-col gap-5 border-t border-garis p-5 md:p-8">
        <h2 class="text-lg font-semibold">
          Berkas lamaran
        </h2>
        <div class="grid gap-5 md:grid-cols-2">
          <FileField
            :id="ids.cvFileId"
            v-model="form.cvFileId"
            label="CV"
            category="cv"
            :current="page.profile?.cv ?? null"
            :error="errors.cvFileId"
          />
          <FileField
            :id="ids.ktmFileId"
            v-model="form.ktmFileId"
            label="Kartu tanda mahasiswa (KTM)"
            category="ktm"
            :current="page.profile?.ktm ?? null"
            :error="errors.ktmFileId"
          />
          <FileField
            :id="ids.transkripFileId"
            v-model="form.transkripFileId"
            label="Transkrip nilai"
            category="transkrip"
            optional
            :current="page.profile?.transkrip ?? null"
            :error="errors.transkripFileId"
          />
          <BaseField
            :id="ids.portofolioUrl"
            v-slot="field"
            label="Portofolio"
            optional
            hint="Tautan LinkedIn, GitHub, Behance, atau situs pribadi."
            :error="errors.portofolioUrl"
          >
            <TextInput
              :id="field.id"
              v-model="form.portofolioUrl"
              type="url"
              inputmode="url"
              placeholder="https://"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <div class="flex flex-col gap-1">
          <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
            <input
              :id="ids.mahasiswaAktif"
              v-model="form.mahasiswaAktif"
              type="checkbox"
              class="mt-1 size-4 shrink-0 accent-tautan"
              :aria-describedby="errors.mahasiswaAktif ? 'galat-aktif' : undefined"
            >
            Saya masih terdaftar sebagai mahasiswa aktif di kampus di atas.
          </label>
          <p
            v-if="errors.mahasiswaAktif"
            id="galat-aktif"
            class="text-sm text-bahaya"
          >
            {{ errors.mahasiswaAktif }}
          </p>
        </div>
      </div>

      <div class="flex flex-col-reverse gap-3 border-t border-garis px-5 py-4 md:flex-row md:justify-end md:px-8">
        <BaseButton
          type="submit"
          :loading="saving"
          loading-text="Menyimpan…"
          class="max-md:w-full"
        >
          Simpan profil
        </BaseButton>
      </div>
    </form>
  </div>
</template>
