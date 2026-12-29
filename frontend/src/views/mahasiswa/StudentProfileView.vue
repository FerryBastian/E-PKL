<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { listMajors } from '../../api/references';
import { cancelStudentAccount, getStudentProfile, saveStudentProfile, searchCampuses, searchSchools } from '../../api/students';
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
import { segmentedGroup, segmentedItem } from '../../components/button-classes';
import { provinces } from '../../lib/provinces';
import { backOverride } from '../../lib/back-navigation';
import { gradeLabels, levelLabels } from '../../lib/status';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Profil pendaftar mandiri: diisi sekali, dipakai untuk setiap pendaftaran. Instansi dipilih dari saran (alamatnya ikut)
// atau diketik manual dengan alamatnya. Dua bentuk menurut kategori:
// - mahasiswa (2026-11-11): NIM, program studi, jenjang, semester, IPK opsional, CV dan KTM wajib, transkrip dan
//   portofolio opsional;
// - siswa SMK/SMA (2026-11-17, sengaja ringkas): NISN, jurusan, kelas, dan nama guru pembimbing, tanpa berkas.
// Keduanya mengisi nomor telepon instansi yang bisa dihubungi terkait PKL.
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
const schoolTypes = [
  { value: 'smk', label: 'SMK' },
  { value: 'sma', label: 'SMA' },
  { value: 'lainnya', label: 'MA, MAK, atau sederajat' },
];
const levels = Object.entries(levelLabels).map(([value, label]) => ({ value, label }));
const grades = Object.entries(gradeLabels).map(([value, label]) => ({ value: Number(value), label }));
const categories = [{ value: 'siswa', label: 'Siswa SMK/SMA' }, { value: 'mahasiswa', label: 'Mahasiswa' }];

// Kategori dari profil tersimpan, lalu dari pilihan di halaman Pilih jenis akun (?jenis=), lalu dari sesi.
const kategori = ref('mahasiswa');
const siswa = computed(() => kategori.value === 'siswa');
const form = reactive({
  nama: '', phone: '', nim: '', majorId: null, jenjang: null, semester: '', ipk: '', kelas: null, guruPembimbing: '', teleponInstansi: '',
  kampusName: '', kampusType: null, address: '', city: '', province: null,
  cvFileId: null, ktmFileId: null, transkripFileId: null, portofolioUrl: '', aktif: false,
});
// Kata yang berbeda menurut kategori.
const word = computed(() => (siswa.value
  ? { instansi: 'sekolah', Instansi: 'Sekolah', nomor: 'NISN', jurusan: 'Jurusan', kartu: 'kartu pelajar', daftar: 'pendaftaran' }
  : { instansi: 'kampus', Instansi: 'Kampus', nomor: 'NIM', jurusan: 'Program studi', kartu: 'KTM', daftar: 'lamaran' }));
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
    kategori.value = profile?.kategori ?? (route.query.jenis === 'siswa' ? 'siswa' : auth.user.kategoriPelamar ?? 'mahasiswa');
    if (profile) {
      Object.assign(form, {
        phone: profile.phone, nim: profile.nim, majorId: profile.majorId, jenjang: profile.jenjang, semester: profile.semester === null ? '' : String(profile.semester),
        ipk: profile.ipk === null ? '' : String(profile.ipk), kelas: profile.kelas, guruPembimbing: profile.guruPembimbing ?? '',
        teleponInstansi: profile.teleponInstansi ?? '', kampusName: profile.school.name, kampusType: profile.school.type,
        address: profile.school.address ?? '', city: profile.school.city ?? '', province: profile.school.province ?? null,
        cvFileId: profile.cvFileId, ktmFileId: profile.ktmFileId, transkripFileId: profile.transkripFileId,
        portofolioUrl: profile.portofolioUrl ?? '', aktif: true,
      });
      picked.value = { ...profile.school, kampusId: profile.school.kampusId };
    }
    page.value = { state: 'ready', profile };
  } catch {
    page.value = { state: 'error', profile: null };
  }
}
onMounted(load);

// Ganti kategori sebelum profil pertama disimpan: instansi yang sudah dipilih tidak cocok lagi, jadi dikosongkan.
function chooseCategory(value) {
  if (value === kategori.value) return;
  kategori.value = value;
  picked.value = null;
  Object.assign(form, { kampusName: '', kampusType: null, address: '', city: '', province: null });
  errors.value = {};
}

function onPick(item) {
  picked.value = item;
  if (!item) return;
  Object.assign(form, { kampusType: item.type ?? 'lainnya', address: item.address ?? '', city: item.city ?? '', province: item.province ?? null });
}

const ids = {
  nama: 'm-nama', phone: 'm-hp', 'kampus.name': 'm-kampus', 'kampus.type': 'm-jenis-kampus', 'kampus.address': 'm-alamat', 'kampus.city': 'm-kota',
  'kampus.province': 'm-provinsi', nim: 'm-nim', majorId: 'm-prodi', jenjang: 'm-jenjang', semester: 'm-semester', ipk: 'm-ipk',
  kelas: 'm-kelas', guruPembimbing: 'm-guru', teleponInstansi: 'm-telepon-instansi',
  cvFileId: 'm-cv', ktmFileId: 'm-ktm', transkripFileId: 'm-transkrip', portofolioUrl: 'm-portofolio', mahasiswaAktif: 'm-aktif', siswaAktif: 'm-aktif',
};
const labels = computed(() => ({
  nama: 'Nama lengkap', phone: 'Nomor HP', 'kampus.name': `Nama ${word.value.instansi}`, 'kampus.type': `Jenis ${word.value.instansi}`,
  'kampus.address': `Alamat ${word.value.instansi}`, 'kampus.city': 'Kabupaten/kota', 'kampus.province': 'Provinsi', nim: word.value.nomor,
  majorId: word.value.jurusan, jenjang: 'Jenjang', semester: 'Semester', ipk: 'IPK', kelas: 'Kelas', guruPembimbing: 'Guru pembimbing',
  teleponInstansi: `Telepon ${word.value.instansi}`, cvFileId: 'CV', ktmFileId: 'KTM', transkripFileId: 'Transkrip nilai', portofolioUrl: 'Portofolio',
  mahasiswaAktif: 'Pernyataan', siswaAktif: 'Pernyataan',
}));
const errors = ref({});
// Kunci galat mengikuti isian server ("kampus.name"); nilainya dipetakan dari form supaya galat hilang saat isian diubah.
const asSubmitted = () => ({
  ...form,
  kampus: { name: form.kampusName, type: form.kampusType, address: form.address, city: form.city, province: form.province },
  mahasiswaAktif: form.aktif,
  siswaAktif: form.aktif,
});
useErrorReset(errors, asSubmitted);
const formError = ref('');
const saving = ref(false);
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: ids[field] ?? ids.nama, message: `${labels.value[field] ?? 'Isian'}: ${message}` })));
const aktifError = computed(() => errors.value.mahasiswaAktif ?? errors.value.siswaAktif);

// Profil pertama belum tersimpan: tombol Kembali di bilah atas membatalkan pilihan jenis akun (salah pilih, mis. mau
// jadi instansi tetapi menekan Siswa) dan membuka lagi halaman Pilih jenis akun dengan tujuan semula (2026-11-17).
async function cancelChoice() {
  formError.value = '';
  try {
    await cancelStudentAccount();
    await auth.refreshSession();
    toast.success('Pilihan jenis akun dibatalkan.');
    router.replace({ name: 'jenis-akun', query: typeof route.query.redirect === 'string' ? { redirect: route.query.redirect } : {} });
  } catch (error) {
    formError.value = error.message;
  }
}
watch(() => page.value.state === 'ready' && !page.value.profile, (firstTime) => { backOverride.value = firstTime ? cancelChoice : null; }, { immediate: true });
onBeforeUnmount(() => { backOverride.value = null; });

const redirectTarget = () => {
  const target = route.query.redirect;
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : { name: 'lamaran-saya' };
};

const REQUIRED = {
  common: ['nama', 'phone', 'nim', 'majorId', 'teleponInstansi', 'kampus.name', 'kampus.type', 'kampus.address', 'kampus.city', 'kampus.province'],
  mahasiswa: ['jenjang', 'semester', 'cvFileId', 'ktmFileId'],
  siswa: ['kelas', 'guruPembimbing'],
};
const FILE_MESSAGES = { cvFileId: 'Unggah CV.', ktmFileId: 'Unggah KTM.' };
function emptyRequired() {
  const values = asSubmitted();
  const valueOf = (key) => key.split('.').reduce((v, k) => v?.[k], values);
  const keys = [...REQUIRED.common, ...REQUIRED[siswa.value ? 'siswa' : 'mahasiswa']];
  const missing = Object.fromEntries(keys.filter((key) => String(valueOf(key) ?? '').trim() === '').map((key) => [key, FILE_MESSAGES[key] ?? 'Wajib diisi.']));
  const aktif = siswa.value ? 'siswaAktif' : 'mahasiswaAktif';
  if (!form.aktif) missing[aktif] = `Centang pernyataan bahwa Anda masih ${siswa.value ? 'siswa' : 'mahasiswa'} aktif.`;
  return missing;
}

async function submit() {
  errors.value = {};
  formError.value = '';
  // Semua isian wajib yang kosong dicek sekaligus sebelum dikirim (audit 2026-11-19: dulu hanya CV dan KTM, lalu sisanya
  // muncul setelah kiriman kedua). CV dan KTM wajib di sini saja; server membolehkan profil tersimpan tanpa keduanya.
  const missing = emptyRequired();
  if (Object.keys(missing).length) {
    errors.value = missing;
    return;
  }
  saving.value = true;
  const firstTime = !page.value.profile;
  try {
    const common = {
      kategori: kategori.value, nama: form.nama, phone: form.phone, nim: form.nim, majorId: form.majorId, teleponInstansi: form.teleponInstansi,
      kampus: {
        name: form.kampusName, type: form.kampusType ?? '', address: form.address, city: form.city, province: form.province ?? '',
        npsn: siswa.value ? picked.value?.npsn ?? '' : '', kampusId: siswa.value ? '' : picked.value?.kampusId ?? '',
      },
    };
    const profile = await saveStudentProfile(siswa.value
      ? { ...common, kelas: form.kelas, guruPembimbing: form.guruPembimbing, siswaAktif: form.aktif }
      : {
        ...common, jenjang: form.jenjang, semester: form.semester, ipk: form.ipk,
        cvFileId: form.cvFileId, ktmFileId: form.ktmFileId, transkripFileId: form.transkripFileId, portofolioUrl: form.portofolioUrl,
        mahasiswaAktif: form.aktif,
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
      <template v-if="siswa">
        Profil ini dipakai untuk setiap pendaftaran PKL Anda. Dokumen seperti kartu pelajar baru diminta setelah Anda diterima.
      </template>
      <template v-else>
        Profil ini dipakai untuk setiap lamaran Anda. Surat pengantar dari kampus diunggah saat melamar karena ditujukan ke program PKL tertentu.
      </template>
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
        <!-- Kategori bisa diganti selama profil belum disimpan; setelahnya terkunci bersama pendaftarannya. -->
        <fieldset
          v-if="!page.profile"
          class="flex flex-col gap-2"
        >
          <legend class="mb-1 text-sm font-medium text-teks">
            Saya mendaftar sebagai
          </legend>
          <div :class="[segmentedGroup, 'self-start']">
            <button
              v-for="c in categories"
              :key="c.value"
              type="button"
              :class="segmentedItem(kategori === c.value)"
              :aria-pressed="kategori === c.value ? 'true' : 'false'"
              @click="chooseCategory(c.value)"
            >
              {{ c.label }}
            </button>
          </div>
        </fieldset>
        <h2 class="text-lg font-semibold">
          Data diri
        </h2>
        <BaseField
          :id="ids.nama"
          v-slot="field"
          label="Nama lengkap"
          :hint="`Sesuai ${word.kartu}, bukan nama akun Google. Nama ini dipakai di undangan interview, surat balasan, dan sertifikat.`"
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
          {{ siswa ? 'Sekolah dan jurusan' : 'Kampus dan studi' }}
        </h2>
        <BaseField
          :id="ids['kampus.name']"
          v-slot="field"
          :label="`Nama ${word.instansi}`"
          hint="Ketik minimal 3 huruf untuk melihat saran. Nama yang tidak ada di saran tetap bisa dipakai."
          :error="errors['kampus.name']"
        >
          <InstitutionNameInput
            :id="field.id"
            :key="kategori"
            v-model="form.kampusName"
            :search="siswa ? searchSchools : searchCampuses"
            :label="`Saran nama ${word.instansi}`"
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
            :label="`Jenis ${word.instansi}`"
            :error="errors['kampus.type']"
          >
            <SelectInput
              :id="field.id"
              v-model="form.kampusType"
              :options="siswa ? schoolTypes : campusTypes"
              :placeholder="`Pilih jenis ${word.instansi}`"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids['kampus.address']"
            v-slot="field"
            :label="`Alamat ${word.instansi}`"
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
            :label="word.nomor"
            :hint="siswa ? '10 angka, tertera di kartu pelajar atau rapor.' : ''"
            :error="errors.nim"
          >
            <TextInput
              :id="field.id"
              v-model="form.nim"
              autocomplete="off"
              :inputmode="siswa ? 'numeric' : 'text'"
              class="font-mono"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids.majorId"
            v-slot="field"
            :label="word.jurusan"
            :hint="`Semua ${word.jurusan.toLowerCase()} bisa ${siswa ? 'mendaftar' : 'melamar'} ke semua program PKL. Setiap program menyebut jurusan utamanya.`"
            :error="errors.majorId"
          >
            <SelectInput
              :id="field.id"
              v-model="form.majorId"
              :options="majors"
              :placeholder="`Pilih ${word.jurusan.toLowerCase()}`"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <div
          v-if="siswa"
          class="grid gap-5 sm:grid-cols-[10rem_minmax(0,1fr)]"
        >
          <BaseField
            :id="ids.kelas"
            v-slot="field"
            label="Kelas"
            :error="errors.kelas"
          >
            <SelectInput
              :id="field.id"
              v-model="form.kelas"
              :options="grades"
              placeholder="Pilih"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            :id="ids.guruPembimbing"
            v-slot="field"
            label="Guru pembimbing"
            hint="Guru atau BKK yang menangani PKL Anda di sekolah."
            :error="errors.guruPembimbing"
          >
            <TextInput
              :id="field.id"
              v-model="form.guruPembimbing"
              autocomplete="off"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <div
          v-else
          class="grid gap-5 sm:grid-cols-3"
        >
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
          Kontak {{ word.instansi }}
        </h2>
        <BaseField
          :id="ids.teleponInstansi"
          v-slot="field"
          :label="`Telepon ${word.instansi}`"
          :hint="siswa
            ? 'Nomor sekolah, guru pembimbing, atau BKK yang bisa dihubungi terkait PKL. Bila nomor HP, sekolah menerima kabar lewat WhatsApp saat Anda diterima.'
            : 'Nomor bagian akademik, program studi, atau dosen pembimbing yang bisa dihubungi terkait magang.'"
          :error="errors.teleponInstansi"
        >
          <TextInput
            :id="field.id"
            v-model="form.teleponInstansi"
            type="tel"
            inputmode="tel"
            class="md:max-w-xs"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col gap-1">
          <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
            <input
              :id="ids.mahasiswaAktif"
              v-model="form.aktif"
              type="checkbox"
              class="mt-1 size-4 shrink-0 accent-tautan"
              :aria-describedby="aktifError ? 'galat-aktif' : undefined"
            >
            Saya masih terdaftar sebagai {{ siswa ? 'siswa' : 'mahasiswa' }} aktif di {{ word.instansi }} di atas.
          </label>
          <p
            v-if="aktifError"
            id="galat-aktif"
            class="text-sm text-bahaya"
          >
            {{ aktifError }}
          </p>
        </div>
      </div>

      <div
        v-if="!siswa"
        class="flex flex-col gap-5 border-t border-garis p-5 md:p-8"
      >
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
