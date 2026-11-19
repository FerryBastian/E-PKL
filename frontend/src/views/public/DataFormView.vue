<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import Checkmark from '@carbon/icons/es/checkmark/16';
import { downloadStatementDraft, getDataForm, submitDataForm } from '../../api/public';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import LocalFileField from '../../components/LocalFileField.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { dataFormProgress } from '../../lib/data-form-progress';
import { useCompanyStore } from '../../stores/company';
import { formatPeriod } from '../../lib/format';

const route = useRoute();
const company = useCompanyStore();
const token = String(route.params.token);
const page = ref({ state: 'loading', data: null, message: '' });
const form = reactive({
  tempatLahir: '', tanggalLahir: '', alamat: '', phone: '', phoneWali: '', bankName: null, noRekening: '', namaPemilikRekening: '', hubunganPemilik: '', persetujuanWali: false,
  namaOrangTua: '', pekerjaanOrangTua: '', butuhUangSaku: '', alasanUangSaku: '',
  // Opsional sejak 2026-11-13; NIK kosong berarti tidak diubah (yang tersimpan hanya ditampilkan tersamar).
  nik: '', nisnNim: '',
});
const documents = reactive({});

onMounted(async () => {
  try {
    const data = await getDataForm(token);
    // Identitas di kepala halaman mengikuti perusahaan tempat siswa PKL (docs/multi-perusahaan.md); temanya tetap bawaan.
    company.use(data.company?.kode ?? null);
    for (const key of Object.keys(form)) if (data.data[key]) form[key] = data.data[key];
    form.nisnNim = data.nisnNim ?? '';
    page.value = { state: 'ready', data, message: '' };
  } catch (error) {
    // 400 berarti tautan terpotong (format token tidak sah), bukan isian yang salah (audit 2026-11-19).
    const message = error.status === 400
      ? 'Tautan ini tidak lengkap. Buka lagi tautan dari email Anda, atau salin seluruh alamatnya sampai akhir.'
      : error.status ? error.message : 'Formulir tidak dapat dimuat. Periksa koneksi lalu muat ulang halaman.';
    page.value = { state: 'error', data: null, message };
  }
});

// Peserta di bawah 18 tahun wajib mencantumkan HP orang tua atau wali (dicek juga di server).
const isMinor = computed(() => {
  if (!form.tanggalLahir) return false;
  const birth = new Date(`${form.tanggalLahir}T00:00:00Z`);
  const limit = new Date();
  limit.setUTCFullYear(limit.getUTCFullYear() - 18);
  return birth > limit;
});
const bankOptions = computed(() => page.value.data?.banks.map((b) => ({ value: b, label: b })) ?? []);
const savedAccount = computed(() => page.value.data?.data.noRekeningTersimpan);
const savedNik = computed(() => page.value.data?.data.nikTersimpan);
// Peserta yang PKL-nya sudah berjalan memperbarui datanya (2026-11-13): isian lama sudah terisi dan boleh dibetulkan.
const updating = computed(() => page.value.data?.mode === 'pembaruan');
// Surat pernyataan (review klien butir 7) punya bagiannya sendiri: isian, unduh PDF terisi, lalu unggah scan.
const statementDoc = computed(() => page.value.data?.documents.find((d) => d.type === 'surat_pernyataan'));
const otherDocs = computed(() => page.value.data?.documents.filter((d) => d.type !== 'surat_pernyataan') ?? []);
const STATEMENT_FIELDS = ['tempatLahir', 'tanggalLahir', 'alamat', 'namaOrangTua', 'pekerjaanOrangTua', 'butuhUangSaku', 'alasanUangSaku'];
const statementBusy = ref(false);
const statementError = ref('');
async function downloadStatement() {
  statementBusy.value = true;
  statementError.value = '';
  for (const field of STATEMENT_FIELDS) delete errors.value[field];
  try {
    await downloadStatementDraft(token, Object.fromEntries(STATEMENT_FIELDS.map((f) => [f, form[f] || undefined])));
  } catch (error) {
    if (error.details) errors.value = { ...errors.value, ...Object.fromEntries(error.details.map((d) => [d.field, d.message])) };
    statementError.value = error.details ? 'Lengkapi isian yang ditandai supaya surat bisa dibuat.' : error.message;
  } finally {
    statementBusy.value = false;
  }
}

// Penanda kemajuan di HP: memakai keadaan Jejak Tahap (selesai, sekarang, berikutnya) dan menempel saat formulir digulir.
const progress = computed(() => {
  const sections = dataFormProgress({ form, documents, docs: page.value.data?.documents ?? [], savedAccount: savedAccount.value, isMinor: isMinor.value });
  const current = sections.findIndex((section) => !section.done);
  return sections.map((section, i) => ({ ...section, state: section.done ? 'selesai' : i === current ? 'sekarang' : 'berikutnya' }));
});
const progressMarker = {
  selesai: 'border-garis-kuat bg-permukaan text-teks-lembut',
  sekarang: 'border-tautan bg-primer',
  berikutnya: 'border-garis-kuat bg-permukaan',
};
const progressLabel = { selesai: 'text-teks-lembut', sekarang: 'font-semibold text-teks', berikutnya: 'text-teks-samar' };
function goToSection(id) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

const ids = {
  nisnNim: 'd-nisn', nik: 'd-nik', tempatLahir: 'd-tempat', tanggalLahir: 'd-tanggal', alamat: 'd-alamat', phone: 'd-hp', phoneWali: 'd-wali', bankName: 'd-bank', noRekening: 'd-rekening',
  namaPemilikRekening: 'd-pemilik', hubunganPemilik: 'd-hubungan-sendiri', persetujuanWali: 'd-persetujuan',
  namaOrangTua: 'd-ortu', pekerjaanOrangTua: 'd-pekerjaan', butuhUangSaku: 'd-uangsaku-ya', alasanUangSaku: 'd-alasan',
};
const errors = ref({});
useErrorReset(errors, () => ({ ...form, dokumen: documents }));
const formError = ref('');
const saving = ref(false);
const done = ref('');
const pending = ref(false);
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => {
  const doc = field.match(/^dokumen\.(\w+)$/);
  return { id: doc ? `d-dok-${doc[1]}` : ids[field] ?? 'd-tempat', message };
}));

async function submit() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    const { data, message } = await submitDataForm(token, form, documents);
    pending.value = Boolean(data?.menungguSuratPernyataan);
    done.value = message;
    window.scrollTo({ top: 0 });
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="max-w-xl">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat formulir data diri…"
    />
    <InlineAlert
      v-else-if="page.state === 'error'"
      tone="bahaya"
      title="Formulir tidak bisa dibuka"
    >
      {{ page.message }}
    </InlineAlert>
    <InlineAlert
      v-else-if="done && pending"
      tone="info"
      title="Data diri tersimpan, surat pernyataan belum diunggah"
    >
      <p>{{ done }} Setelah surat ditandatangani, buka lagi tautan dari email Anda dan unggah scan atau fotonya di bagian Surat pernyataan.</p>
    </InlineAlert>
    <InlineAlert
      v-else-if="done"
      tone="sukses"
      title="Data diri terkirim"
    >
      {{ done }} Jika ada dokumen yang perlu diperbaiki, HRD mengirim tautan baru ke email Anda. Halaman ini sudah tidak bisa dipakai lagi.
    </InlineAlert>

    <form
      v-else
      class="flex flex-col gap-6"
      novalidate
      @submit.prevent="submit"
    >
      <nav
        aria-label="Bagian formulir"
        class="sticky top-0 z-10 -mx-4 -mt-1 border-b border-garis bg-dasar px-4 py-1 md:hidden"
      >
        <ol class="grid grid-cols-5">
          <li
            v-for="section in progress"
            :key="section.id"
          >
            <button
              type="button"
              class="flex min-h-11 w-full flex-col items-center justify-center gap-0.5 text-xs"
              :class="progressLabel[section.state]"
              @click="goToSection(section.id)"
            >
              <span
                class="flex size-5 items-center justify-center rounded-full border-2"
                :class="progressMarker[section.state]"
                aria-hidden="true"
              >
                <AppIcon
                  v-if="section.done"
                  :icon="Checkmark"
                />
              </span>
              <span>{{ section.label }}<span class="sr-only">{{ section.done ? ' (lengkap)' : ' (belum lengkap)' }}</span></span>
            </button>
          </li>
        </ol>
      </nav>

      <section class="flex flex-col gap-1 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
        <p class="font-mono text-sm text-teks-lembut">
          {{ page.data.kodePeserta }}
        </p>
        <h2 class="text-lg font-semibold">
          {{ page.data.nama }}
        </h2>
        <p class="text-base text-teks-lembut">
          {{ page.data.sekolah }}
        </p>
        <p class="text-base text-teks">
          PKL di {{ page.data.penempatan }}, {{ formatPeriod(page.data.tanggalMasuk, page.data.tanggalSelesai) }}
        </p>
      </section>

      <p
        v-if="updating"
        class="max-w-prose text-base text-teks-lembut"
      >
        Data yang sudah tercatat di HRD sudah terisi di formulir ini. Lengkapi yang masih kosong, betulkan yang salah, lalu tekan Kirim data diri di bagian bawah. Formulir hanya bisa dikirim satu kali.
      </p>
      <p
        v-else
        class="max-w-prose text-base text-teks-lembut"
      >
        Isi semua bagian lalu tekan Kirim data diri di bagian bawah. Formulir hanya bisa dikirim satu kali; siapkan foto atau PDF kartu pelajar dan Kartu Keluarga sebelum mulai.
      </p>

      <ErrorSummary :errors="summary" />
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>

      <section
        id="bagian-identitas"
        class="flex scroll-mt-16 flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      >
        <h2 class="text-lg font-semibold">
          Identitas
        </h2>
        <BaseField
          :id="ids.nisnNim"
          v-slot="field"
          label="NISN atau NIM"
          hint="NISN untuk siswa SMK/SMA, NIM untuk mahasiswa."
          optional
          :error="errors.nisnNim"
        >
          <TextInput
            :id="field.id"
            v-model="form.nisnNim"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.nik"
          v-slot="field"
          label="NIK"
          :hint="savedNik ? `NIK tersimpan: ${savedNik}. Kosongkan bila tidak berubah.` : '16 angka sesuai KTP atau Kartu Keluarga.'"
          optional
          :error="errors.nik"
        >
          <TextInput
            :id="field.id"
            v-model="form.nik"
            inputmode="numeric"
            autocomplete="off"
            maxlength="16"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.tempatLahir"
          v-slot="field"
          label="Tempat lahir"
          :error="errors.tempatLahir"
        >
          <TextInput
            :id="field.id"
            v-model="form.tempatLahir"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.tanggalLahir"
          v-slot="field"
          label="Tanggal lahir"
          :error="errors.tanggalLahir"
        >
          <TextInput
            :id="field.id"
            v-model="form.tanggalLahir"
            type="date"
            autocomplete="bday"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.alamat"
          v-slot="field"
          label="Alamat tempat tinggal"
          hint="Tulis lengkap: jalan, nomor, RT/RW, kelurahan, kota."
          :error="errors.alamat"
        >
          <TextArea
            :id="field.id"
            v-model="form.alamat"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </section>

      <section
        id="bagian-kontak"
        class="flex scroll-mt-16 flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      >
        <h2 class="text-lg font-semibold">
          Kontak
        </h2>
        <p
          v-if="page.data.email"
          class="text-base text-teks"
        >
          Email: <span class="break-all">{{ page.data.email }}</span>
          <span class="block text-sm text-teks-lembut">Email ini dipakai untuk akun DBIS. Hubungi HRD jika perlu diganti.</span>
        </p>
        <p
          v-else
          class="text-base text-teks-lembut"
        >
          Belum ada email yang tercatat. Hubungi HRD bila ingin menambahkannya.
        </p>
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
        <BaseField
          :id="ids.phoneWali"
          v-slot="field"
          label="Nomor HP orang tua atau wali"
          :optional="!isMinor"
          :hint="isMinor ? 'Wajib untuk peserta di bawah 18 tahun.' : ''"
          :error="errors.phoneWali"
        >
          <TextInput
            :id="field.id"
            v-model="form.phoneWali"
            type="tel"
            inputmode="tel"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </section>

      <section
        id="bagian-rekening"
        class="flex scroll-mt-16 flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      >
        <h2 class="text-lg font-semibold">
          Rekening
        </h2>
        <p class="text-base text-teks-lembut">
          Rekening bank atas nama sendiri atau orang tua. E-wallet (GoPay, OVO, DANA, dan sejenisnya) tidak diterima.
        </p>
        <BaseField
          :id="ids.bankName"
          v-slot="field"
          label="Bank"
          :error="errors.bankName"
        >
          <SelectInput
            :id="field.id"
            v-model="form.bankName"
            :options="bankOptions"
            placeholder="Pilih bank"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.noRekening"
          v-slot="field"
          label="Nomor rekening"
          :optional="Boolean(savedAccount)"
          :hint="savedAccount ? `Tersimpan ${savedAccount}. Kosongkan jika tidak berubah.` : 'Angka saja, tanpa spasi atau tanda.'"
          :error="errors.noRekening"
        >
          <TextInput
            :id="field.id"
            v-model="form.noRekening"
            inputmode="numeric"
            autocomplete="off"
            class="font-mono"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.namaPemilikRekening"
          v-slot="field"
          label="Nama pemilik rekening"
          hint="Sesuai buku tabungan."
          :error="errors.namaPemilikRekening"
        >
          <TextInput
            :id="field.id"
            v-model="form.namaPemilikRekening"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <fieldset :aria-describedby="errors.hubunganPemilik ? 'd-hubungan-error' : undefined">
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Pemilik rekening
          </legend>
          <label class="flex min-h-11 items-center gap-3 text-base text-teks">
            <input
              :id="ids.hubunganPemilik"
              v-model="form.hubunganPemilik"
              type="radio"
              value="sendiri"
              class="size-4 accent-tautan"
            >
            Rekening saya sendiri
          </label>
          <label class="flex min-h-11 items-center gap-3 text-base text-teks">
            <input
              v-model="form.hubunganPemilik"
              type="radio"
              value="orang_tua"
              class="size-4 accent-tautan"
            >
            Rekening orang tua
          </label>
          <p
            v-if="errors.hubunganPemilik"
            id="d-hubungan-error"
            class="mt-1 text-sm text-bahaya"
          >
            {{ errors.hubunganPemilik }}
          </p>
        </fieldset>
      </section>

      <section
        id="bagian-pernyataan"
        class="flex scroll-mt-16 flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      >
        <h2 class="text-lg font-semibold">
          Surat pernyataan
        </h2>
        <p class="max-w-prose text-base text-teks-lembut">
          Surat pernyataan PKL ditandatangani Anda di atas materai Rp10.000, orang tua atau wali, dan guru pembimbing. Isi data di bawah, unduh suratnya, cetak dan tanda tangani, lalu unggah scan atau fotonya.
        </p>
        <BaseField
          :id="ids.namaOrangTua"
          v-slot="field"
          label="Nama orang tua atau wali"
          :error="errors.namaOrangTua"
        >
          <TextInput
            :id="field.id"
            v-model="form.namaOrangTua"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.pekerjaanOrangTua"
          v-slot="field"
          label="Pekerjaan orang tua atau wali"
          :error="errors.pekerjaanOrangTua"
        >
          <TextInput
            :id="field.id"
            v-model="form.pekerjaanOrangTua"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <fieldset :aria-describedby="errors.butuhUangSaku ? 'd-uangsaku-error' : undefined">
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Uang saku dari perusahaan
          </legend>
          <label class="flex min-h-11 items-center gap-3 text-base text-teks">
            <input
              :id="ids.butuhUangSaku"
              v-model="form.butuhUangSaku"
              type="radio"
              value="ya"
              class="size-4 accent-tautan"
            >
            Saya membutuhkan uang saku
          </label>
          <label class="flex min-h-11 items-center gap-3 text-base text-teks">
            <input
              v-model="form.butuhUangSaku"
              type="radio"
              value="tidak"
              class="size-4 accent-tautan"
            >
            Saya tidak membutuhkan uang saku
          </label>
          <p
            v-if="errors.butuhUangSaku"
            id="d-uangsaku-error"
            class="mt-1 text-sm text-bahaya"
          >
            {{ errors.butuhUangSaku }}
          </p>
        </fieldset>
        <BaseField
          :id="ids.alasanUangSaku"
          v-slot="field"
          label="Alasan pilihan uang saku"
          optional
          :error="errors.alasanUangSaku"
        >
          <TextArea
            :id="field.id"
            v-model="form.alasanUangSaku"
            :rows="2"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <InlineAlert
          v-if="statementError"
          tone="bahaya"
        >
          {{ statementError }}
        </InlineAlert>
        <BaseButton
          variant="secondary"
          class="self-start max-sm:w-full"
          :loading="statementBusy"
          loading-text="Membuat surat…"
          @click="downloadStatement"
        >
          Unduh surat pernyataan (PDF)
        </BaseButton>
        <div
          v-if="statementDoc"
          class="flex flex-col gap-2 border-t border-garis pt-4"
        >
          <div
            v-if="statementDoc.status"
            class="flex flex-wrap items-center gap-2 text-sm text-teks-lembut"
          >
            <StatusChip :value="statementDoc.status" />
            <span class="break-all">{{ statementDoc.fileName }}</span>
          </div>
          <InlineAlert
            v-if="statementDoc.status === 'ditolak'"
            tone="warn"
          >
            Catatan HRD: {{ statementDoc.note }}
          </InlineAlert>
          <LocalFileField
            :id="`d-dok-${statementDoc.type}`"
            v-model="documents[statementDoc.type]"
            :label="`Scan surat pernyataan yang sudah ditandatangani${statementDoc.status && statementDoc.status !== 'ditolak' ? ', unggah lagi hanya jika ingin mengganti' : ''}`"
            :error="errors[`dokumen.${statementDoc.type}`]"
          />
          <p
            v-if="!statementDoc.status"
            class="text-sm text-teks-lembut"
          >
            Belum ditandatangani? Kirim data diri dulu. Tautan ini tetap bisa dibuka untuk mengunggah scan-nya nanti.
          </p>
        </div>
      </section>

      <section
        id="bagian-dokumen"
        class="flex scroll-mt-16 flex-col gap-5 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      >
        <h2 class="text-lg font-semibold">
          Dokumen
        </h2>
        <div
          v-for="doc in otherDocs"
          :key="doc.type"
          class="flex flex-col gap-2 border-t border-garis pt-4 first-of-type:border-0 first-of-type:pt-0"
        >
          <div
            v-if="doc.status"
            class="flex flex-wrap items-center gap-2 text-sm text-teks-lembut"
          >
            <StatusChip :value="doc.status" />
            <span class="break-all">{{ doc.fileName }}</span>
          </div>
          <InlineAlert
            v-if="doc.status === 'ditolak'"
            tone="warn"
          >
            Catatan HRD: {{ doc.note }}
          </InlineAlert>
          <LocalFileField
            :id="`d-dok-${doc.type}`"
            v-model="documents[doc.type]"
            :label="`${doc.label}${doc.required ? '' : ' (opsional)'}${doc.status && doc.status !== 'ditolak' ? ', unggah lagi hanya jika ingin mengganti' : ''}`"
            :error="errors[`dokumen.${doc.type}`]"
          />
        </div>
      </section>

      <div
        v-if="isMinor"
        class="flex flex-col gap-1 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      >
        <label class="flex min-h-11 items-start gap-3 text-base text-teks">
          <input
            :id="ids.persetujuanWali"
            v-model="form.persetujuanWali"
            type="checkbox"
            class="mt-1 size-4 shrink-0 rounded-sm accent-tautan"
            :aria-invalid="errors.persetujuanWali ? 'true' : undefined"
            :aria-describedby="errors.persetujuanWali ? 'd-persetujuan-error' : undefined"
          >
          Orang tua atau wali saya sudah mengetahui dan menyetujui data diri, rekening, dan dokumen ini dipakai untuk keperluan PKL.
        </label>
        <p
          v-if="errors.persetujuanWali"
          id="d-persetujuan-error"
          class="text-sm text-bahaya"
        >
          {{ errors.persetujuanWali }}
        </p>
      </div>

      <BaseButton
        type="submit"
        :loading="saving"
        loading-text="Mengirim data…"
        block
      >
        Kirim data diri
      </BaseButton>
    </form>
  </div>
</template>
