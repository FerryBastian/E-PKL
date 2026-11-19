<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, onMounted, reactive, ref, useId } from 'vue';
import { getActiveCompany, updateActiveCompany, updateNumberFormats } from '../../api/companies';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import CompanyImageField from './CompanyImageField.vue';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Identitas perusahaan aktif (docs/multi-perusahaan.md): kop surat, "Hormat Kami", penanda tangan, sertifikat, dan portal
// publik memakai isian ini. Berlaku untuk perusahaan yang sedang dipilih di kepala aplikasi; menggantikan parameter
// company_profile yang dulu berlaku untuk satu perusahaan.
const auth = useAuthStore();
const toast = useToastStore();
const titleId = useId();
const FIELDS = [
  { key: 'nama', label: 'Nama perusahaan', hint: 'Seperti tertulis di kop surat, mis. PT DTech Inovasi Indonesia.' },
  { key: 'namaSingkat', label: 'Nama singkat', hint: 'Dipakai di pilihan perusahaan, tab, dan {perusahaan} pada format nomor.' },
  { key: 'alamat', label: 'Alamat' },
  { key: 'kota', label: 'Kota', hint: 'Ditulis sebelum tanggal surat.' },
  { key: 'mapsUrl', label: 'Tautan peta', optional: true, type: 'url' },
  { key: 'telepon', label: 'Telepon', optional: true, hint: 'Di kop sertifikat, mis. (0298) 343 0015. Kosong berarti memakai kontak HRD.' },
  { key: 'email', label: 'Email', optional: true, type: 'email', hint: 'Di kop sertifikat. Kosong berarti memakai kontak HRD.' },
  { key: 'penandaTangan', label: 'Nama penanda tangan surat' },
  { key: 'jabatanPenandaTangan', label: 'Jabatan penanda tangan' },
  // Sertifikat PKL (template klien): penanda tangan bisa berbeda dari surat; kosong berarti memakai penanda tangan surat.
  { key: 'penandaTanganSertifikat', label: 'Nama penanda tangan sertifikat', optional: true, hint: 'Kosong berarti memakai penanda tangan surat.' },
  { key: 'jabatanPenandaTanganSertifikat', label: 'Jabatan penanda tangan sertifikat', optional: true },
  { key: 'kodeFormulirSertifikat', label: 'Kode formulir sertifikat', optional: true, hint: 'Dicetak di pojok kanan bawah sertifikat, mis. HRD-FRM-SKM-37-2025.' },
  { key: 'kodeFormulirPernyataan', label: 'Kode formulir surat pernyataan', optional: true, hint: 'Dicetak di pojok kanan bawah surat pernyataan PKL, mis. HRD-FRM-SKM-45-2026.' },
  // Detail lowongan publik (2026-11-11): profil singkat dan fasilitas PKL perusahaan ini.
  { key: 'tentang', label: 'Tentang perusahaan', optional: true, multiline: true, hint: 'Dua sampai tiga kalimat tentang bidang usaha perusahaan. Tampil di setiap detail program PKL.' },
  { key: 'fasilitasPkl', label: 'Fasilitas peserta PKL', optional: true, multiline: true, hint: 'Satu fasilitas per baris, mis. Uang saku sesuai kehadiran, Makan siang, BPJS Ketenagakerjaan. Tampil di setiap detail program PKL; sertifikat sudah ditulis otomatis.' },
];
const IMAGES = [
  { jenis: 'logo', field: 'logoFileId', label: 'Logo', hint: 'Di kop sertifikat.' },
  { jenis: 'cap', field: 'capFileId', label: 'Cap perusahaan', hint: 'Di atas tanda tangan. PNG berlatar transparan.' },
  { jenis: 'tanda_tangan', field: 'tandaTanganFileId', label: 'Tanda tangan', hint: 'Penanda tangan sertifikat. PNG berlatar transparan.' },
  { jenis: 'kop', field: 'kopFileId', label: 'Kop surat', hint: 'Gambar selebar halaman di atas setiap surat. Kosong berarti kop teks nama dan alamat.' },
  { jenis: 'tanda_tangan_surat', field: 'tandaTanganSuratFileId', label: 'Tanda tangan surat', hint: 'Penanda tangan surat, di blok Hormat Kami.' },
  { jenis: 'cap_surat', field: 'capSuratFileId', label: 'Cap atau logo surat', hint: 'Di atas tanda tangan surat. PNG berlatar transparan.' },
];
// Format nomor per jenis surat dan sertifikat (nomor yang biasa dipakai klien). Jenis dengan format sama berbagi satu
// urutan, dan urutan direset setiap tahun.
const NUMBER_FIELDS = [
  { key: 'balasan', label: 'Surat balasan' },
  { key: 'permohonan', label: 'Surat permohonan' },
  { key: 'perpanjangan', label: 'Surat perpanjangan' },
  { key: 'keterangan_pkl', label: 'Surat keterangan PKL' },
  { key: 'pengembalian', label: 'Pengembalian, ditarik instansi' },
  { key: 'pengembalian_pelanggaran', label: 'Pengembalian, pelanggaran' },
  { key: 'pemberhentian', label: 'PKL dikeluarkan' },
  { key: 'sertifikat', label: 'Sertifikat PKL' },
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const now = new Date();
// Contoh nomor pertama tahun ini, supaya kesalahan ketik terlihat sebelum disimpan.
const example = (format) => (format ?? '')
  .replaceAll('{nomor4}', '0001').replaceAll('{nomor}', '001')
  .replaceAll('{perusahaan}', page.value.company?.namaSingkat ?? '').replaceAll('{jenis}', 'BLS')
  .replaceAll('{bulan_romawi}', ROMAN[now.getMonth()]).replaceAll('{tahun}', String(now.getFullYear()));
const numbers = reactive({});
const numberErrors = ref({});
const numberError = ref('');
const savingNumbers = ref(false);
const fillNumbers = (company) => NUMBER_FIELDS.forEach(({ key }) => { numbers[key] = company.formatNomor?.[key] ?? ''; });
const numbersChanged = computed(() => page.value.company && NUMBER_FIELDS.some(({ key }) => numbers[key] !== (page.value.company.formatNomor?.[key] ?? '')));
async function saveNumbers() {
  numberErrors.value = {};
  numberError.value = '';
  savingNumbers.value = true;
  try {
    const company = await updateNumberFormats(Object.fromEntries(NUMBER_FIELDS.map(({ key }) => [key, numbers[key]])));
    page.value = { ...page.value, company: { ...page.value.company, formatNomor: company.formatNomor } };
    fillNumbers(company);
    toast.success('Format nomor disimpan. Surat dan sertifikat berikutnya memakai format ini.');
  } catch (error) {
    if (error.details) numberErrors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else numberError.value = error.message;
  } finally {
    savingNumbers.value = false;
  }
}

const page = ref({ state: 'loading', company: null });
const form = reactive({});
const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const saving = ref(false);
const fill = (company) => FIELDS.forEach(({ key }) => { form[key] = company[key] ?? ''; });
async function load() {
  page.value = { state: 'loading', company: null };
  try {
    const company = await getActiveCompany();
    fill(company);
    fillNumbers(company);
    page.value = { state: 'ready', company };
  } catch {
    page.value = { state: 'error', company: null };
  }
}
onMounted(load);
const changed = computed(() => page.value.company && FIELDS.some(({ key }) => (form[key] ?? '') !== (page.value.company[key] ?? '')));
// Isian sementara dari migration ditandai kurung siku, mis. [NAMA PT BMI].
const placeholder = computed(() => page.value.company && FIELDS.some(({ key }) => /^\[.*\]$/.test(page.value.company[key] ?? '')));

// Gambar disimpan langsung per gambar, terpisah dari formulir teks.
function onImageSaved(company) {
  const images = Object.fromEntries(IMAGES.map(({ field }) => [field, company[field]]));
  page.value = { ...page.value, company: { ...page.value.company, ...images } };
  toast.success('Gambar disimpan.');
}

async function save() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    // Isian opsional yang dikosongkan dikirim sebagai null.
    const body = Object.fromEntries(FIELDS.map(({ key, optional }) => [key, optional ? (form[key].trim() || null) : form[key]]));
    const company = await updateActiveCompany(body);
    fill(company);
    page.value = { state: 'ready', company };
    toast.success('Identitas perusahaan disimpan. Surat dan sertifikat berikutnya memakai isian ini.');
    // Nama di sidebar dan pemilih perusahaan berasal dari profil sesi.
    await auth.reloadProfile().catch(() => {});
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section
    :aria-labelledby="titleId"
    class="rounded-lg border border-garis bg-permukaan"
  >
    <div class="flex flex-col gap-1 border-b border-garis px-4 py-3 md:px-6">
      <h2
        :id="titleId"
        class="text-lg font-semibold"
      >
        Identitas {{ auth.activeCompany?.namaSingkat ?? 'perusahaan' }}
      </h2>
      <p class="text-sm text-teks-lembut">
        Dipakai di kop surat, sertifikat, dan portal publik perusahaan ini. Untuk mengubah perusahaan lain, pilih perusahaannya di kepala aplikasi.
      </p>
    </div>
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat identitas perusahaan…"
    />
    <StateMessage
      v-else-if="page.state === 'error'"
      kind="error"
      message="Identitas perusahaan tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
      class="flex flex-col gap-4 px-4 py-4 md:px-6"
      novalidate
      @submit.prevent="save"
    >
      <InlineAlert
        v-if="placeholder"
        tone="warn"
      >
        Masih ada isian sementara bertanda kurung siku. Ganti dengan data asli sebelum surat perusahaan ini dikirim.
      </InlineAlert>
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>
      <div class="grid gap-4 md:grid-cols-2">
        <BaseField
          v-for="f in FIELDS"
          :key="f.key"
          v-slot="field"
          :class="f.multiline ? 'md:col-span-2' : undefined"
          :label="f.label"
          :hint="f.hint"
          :optional="f.optional"
          :error="errors[f.key]"
        >
          <TextArea
            v-if="f.multiline"
            :id="field.id"
            v-model="form[f.key]"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
          <TextInput
            v-else
            :id="field.id"
            v-model="form[f.key]"
            :type="f.type ?? 'text'"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </div>
      <div class="flex justify-end">
        <BaseButton
          type="submit"
          variant="secondary"
          :disabled="!changed"
          :loading="saving"
          loading-text="Menyimpan…"
        >
          Simpan identitas
        </BaseButton>
      </div>
    </form>
    <form
      v-if="page.state === 'ready'"
      class="flex flex-col gap-3 border-t border-garis px-4 py-4 md:px-6"
      novalidate
      @submit.prevent="saveNumbers"
    >
      <h3 class="text-base font-semibold">
        Format nomor surat dan sertifikat
      </h3>
      <p class="max-w-prose text-sm text-teks-lembut">
        {nomor} urutan 3 digit (atau {nomor4} 4 digit), {bulan_romawi}, {tahun}, {perusahaan}, {jenis}. Jenis dengan format sama memakai satu urutan, dan urutan mulai dari 001 lagi setiap tahun. Nomor yang sudah terbit tidak berubah.
      </p>
      <InlineAlert
        v-if="numberError"
        tone="bahaya"
      >
        {{ numberError }}
      </InlineAlert>
      <div class="grid gap-4 md:grid-cols-2">
        <BaseField
          v-for="f in NUMBER_FIELDS"
          :key="f.key"
          v-slot="field"
          :label="f.label"
          :hint="numbers[f.key] ? `Contoh: ${example(numbers[f.key])}` : ''"
          :error="numberErrors[f.key]"
        >
          <TextInput
            :id="field.id"
            v-model="numbers[f.key]"
            autocomplete="off"
            class="font-mono"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </div>
      <div class="flex justify-end">
        <BaseButton
          type="submit"
          variant="secondary"
          :disabled="!numbersChanged"
          :loading="savingNumbers"
          loading-text="Menyimpan…"
        >
          Simpan format nomor
        </BaseButton>
      </div>
    </form>
    <div
      v-if="page.state === 'ready'"
      class="flex flex-col gap-3 border-t border-garis px-4 py-4 md:px-6"
    >
      <h3 class="text-base font-semibold">
        Gambar surat dan sertifikat
      </h3>
      <p class="text-sm text-teks-lembut">
        Dipakai surat dan sertifikat PKL yang dibuat berikutnya. Unggah PNG atau JPG; cap dan tanda tangan sebaiknya berlatar transparan.
      </p>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CompanyImageField
          v-for="img in IMAGES"
          :key="img.jenis"
          :jenis="img.jenis"
          :label="img.label"
          :hint="img.hint"
          :file-id="page.company[img.field] ?? null"
          @saved="onImageSaved"
        />
      </div>
    </div>
  </section>
</template>
