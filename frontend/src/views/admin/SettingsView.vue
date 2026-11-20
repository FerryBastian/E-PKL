<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { listSettings, updateSetting } from '../../api/settings';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateTime } from '../../lib/format';
import CompanyProfileSection from './CompanyProfileSection.vue';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Pengaturan sistem untuk administrator (workflow bagian C): parameter cut-off, periode pengingat, dokumen, unggahan,
// masa berlaku tautan, format nomor, aspek penilaian, dan profil perusahaan. Setiap parameter disimpan sendiri-sendiri dan
// tercatat di Audit log. Template surat tidak diatur di sini: isinya ditanam di kode (keputusan pengguna 2026-11-09).
const toast = useToastStore();
// Aturan DTECH dan BMI dibedakan (keputusan pengguna 2026-11-16): parameter yang tampil milik perusahaan yang dipilih di
// kepala aplikasi. Hanya aturan akun dan unggahan yang berlaku untuk semua perusahaan, dan hanya itu yang ditandai.
const auth = useAuthStore();

// Bentuk editor dan label per kunci; kunci yang tidak dikenal tampil sebagai teks JSON.
const GROUPS = [
  { title: 'Periode cut-off dan uang saku', keys: ['cutoff_start_day', 'cutoff_end_day', 'uang_saku_maksimal'] },
  { title: 'Pengingat', keys: ['reminder_days_before_end', 'mou_reminder_days', 'anomali_lokasi_hari'] },
  { title: 'Penilaian dan sertifikat', keys: ['evaluation_aspects', 'evaluation_personality', 'evaluation_predicates'] },
  { title: 'Dokumen dan unggahan', keys: ['participant_documents', 'upload_max_size_mb', 'upload_max_image_size_mb', 'upload_allowed_mimes'] },
  { title: 'Kuota dan data', keys: ['monthly_cap', 'data_retention_days'] },
  { title: 'Masa berlaku tautan', keys: ['reset_password_ttl_minutes', 'account_invite_ttl_hours', 'status_link_ttl_days', 'data_form_ttl_days'] },
  { title: 'Kontak', keys: ['hrd_contact'] },
];
const META = {
  cutoff_start_day: { label: 'Tanggal awal cut-off (bulan sebelumnya)', kind: 'number', suffix: 'tanggal' },
  cutoff_end_day: { label: 'Tanggal akhir cut-off', kind: 'number', suffix: 'tanggal' },
  uang_saku_maksimal: { label: 'Uang saku maksimal', kind: 'number', suffix: 'rupiah per periode', hint: 'Uang saku peserta = total worktime ÷ worktime periode × nilai ini. Periode yang sudah divalidasi tetap memakai nilai saat divalidasi.' },
  reminder_days_before_end: { label: 'Pengingat sebelum PKL selesai', kind: 'number', suffix: 'hari' },
  anomali_lokasi_hari: { label: 'Absen di lokasi lain sebelum ditandai', kind: 'number', suffix: 'hari kerja' },
  mou_reminder_days: { label: 'Pengingat MOU sebelum berakhir', kind: 'numberList', hint: 'Pisahkan dengan koma, mis. 90, 60, 30.' },
  evaluation_aspects: { label: 'Kompetensi umum', kind: 'lines', hint: 'Satu kompetensi per baris. Dipakai divisi yang belum punya kompetensi sendiri (diatur HRD di halaman Penilaian).' },
  evaluation_personality: { label: 'Unsur kepribadian', kind: 'lines', hint: 'Satu unsur per baris. Dinilai untuk semua peserta dan dicetak sebagai tabel kedua di daftar nilai sertifikat.' },
  evaluation_predicates: { label: 'Predikat nilai', kind: 'lines', hint: 'Satu per baris: nilai minimal, huruf, lalu nama, mis. 90 A Sangat Baik. Huruf dicetak di daftar nilai, nama di depan sertifikat. Harus ada baris bernilai minimal 0.' },
  participant_documents: { label: 'Dokumen peserta', kind: 'documents' },
  upload_max_size_mb: { label: 'Ukuran maksimal file', kind: 'number', suffix: 'MB', hint: 'Untuk PDF dan dokumen lain. Gambar memakai ukuran maksimal gambar.' },
  upload_max_image_size_mb: { label: 'Ukuran maksimal gambar', kind: 'number', suffix: 'MB', hint: 'Untuk JPG, PNG, dan WEBP. Foto JPG yang lebih besar dikecilkan otomatis di browser sebelum diunggah.' },
  upload_allowed_mimes: { label: 'Jenis file yang diterima', kind: 'mimes' },
  monthly_cap: { label: 'Batas peserta per bulan', kind: 'number', nullable: true, hint: 'Kosongkan bila tidak dibatasi.' },
  data_retention_days: { label: 'Masa simpan dokumen pribadi', kind: 'number', nullable: true, suffix: 'hari', hint: 'Kosongkan bila belum ditetapkan.' },
  reset_password_ttl_minutes: { label: 'Tautan atur ulang kata sandi', kind: 'number', suffix: 'menit' },
  account_invite_ttl_hours: { label: 'Tautan akun baru', kind: 'number', suffix: 'jam' },
  status_link_ttl_days: { label: 'Tautan cek status siswa', kind: 'number', suffix: 'hari' },
  data_form_ttl_days: { label: 'Tautan form data diri', kind: 'number', suffix: 'hari' },
  hrd_contact: {
    label: 'Kontak HRD', kind: 'object', fields: { email: 'Email', phone: 'Telepon' },
    hint: 'Tampil di detail program PKL perusahaan ini, di kaki halaman publik bersama nama perusahaannya, dan di pesan tautan yang sudah tidak berlaku.',
  },
};
const DOCS = { kartu_pelajar: 'Kartu pelajar/KTM', kk: 'Kartu Keluarga', surat_pernyataan: 'Surat pernyataan', ktp: 'KTP', bpjs_tk: 'BPJS Ketenagakerjaan' };
const MIMES = { 'application/pdf': 'PDF', 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WEBP' };

const page = ref({ state: 'loading' });
const items = ref([]);
const drafts = reactive({});
const errors = reactive({});
const saving = ref('');

// Nilai disimpan sebagai draf yang bisa diedit langsung; dikonversi kembali ke bentuk aslinya saat disimpan.
function toDraft(key, value) {
  const kind = META[key]?.kind;
  if (kind === 'number') return value === null ? '' : String(value);
  if (kind === 'numberList') return value.join(', ');
  if (kind === 'lines') return value.join('\n');
  if (kind === 'documents') return Object.fromEntries(Object.keys(DOCS).map((doc) => [doc, value.wajib.includes(doc) ? 'wajib' : value.opsional.includes(doc) ? 'opsional' : 'tidak']));
  if (kind === 'mimes') return Object.fromEntries(Object.keys(MIMES).map((m) => [m, value.includes(m)]));
  if (kind === 'object') return Object.fromEntries(Object.keys(META[key].fields).map((f) => [f, value?.[f] ?? '']));
  if (kind === 'text') return value;
  return JSON.stringify(value);
}
function fromDraft(key, draft) {
  const meta = META[key] ?? {};
  if (meta.kind === 'number') return draft === '' && meta.nullable ? null : Number(draft);
  if (meta.kind === 'numberList') return draft.split(',').map((x) => x.trim()).filter(Boolean).map(Number);
  if (meta.kind === 'lines') return draft.split('\n').map((x) => x.trim()).filter(Boolean);
  if (meta.kind === 'documents') {
    return { wajib: Object.keys(draft).filter((d) => draft[d] === 'wajib'), opsional: Object.keys(draft).filter((d) => draft[d] === 'opsional') };
  }
  if (meta.kind === 'mimes') return Object.keys(draft).filter((m) => draft[m]);
  if (meta.kind === 'object') return Object.fromEntries(Object.entries(draft).map(([f, v]) => [f, typeof v === 'string' && v.trim() === '' ? null : v]));
  if (meta.kind === 'text') return draft;
  return JSON.parse(draft);
}
const changed = (item) => JSON.stringify(toDraft(item.key, item.value)) !== JSON.stringify(drafts[item.key]);

async function load() {
  page.value = { state: 'loading' };
  try {
    items.value = await listSettings();
    for (const item of items.value) drafts[item.key] = toDraft(item.key, item.value);
    page.value = { state: 'ready' };
  } catch {
    page.value = { state: 'error' };
  }
}
onMounted(load);
const byKey = computed(() => Object.fromEntries(items.value.map((i) => [i.key, i])));
const groups = computed(() => {
  const known = new Set(GROUPS.flatMap((g) => g.keys));
  const extra = items.value.filter((i) => !known.has(i.key)).map((i) => i.key);
  return [...GROUPS, ...(extra.length ? [{ title: 'Lainnya', keys: extra }] : [])].map((g) => ({ ...g, keys: g.keys.filter((k) => byKey.value[k]) }));
});

async function save(item) {
  errors[item.key] = '';
  saving.value = item.key;
  try {
    const updated = await updateSetting(item.key, fromDraft(item.key, drafts[item.key]));
    Object.assign(item, updated);
    drafts[item.key] = toDraft(item.key, updated.value);
    toast.success(`${META[item.key]?.label ?? item.key} disimpan.`);
  } catch (error) {
    errors[item.key] = error.details?.map((d) => d.message).join(' ') || error.message;
  } finally {
    saving.value = '';
  }
}

</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <p class="max-w-prose text-base text-teks-lembut">
      <template v-if="auth.activeCompany">
        Parameter {{ auth.activeCompany.nama }}. Ganti perusahaan di kepala halaman untuk mengatur perusahaan lain; parameter
        bertanda <span class="font-medium text-teks">Berlaku untuk semua perusahaan</span> dipakai bersama.
      </template>
      Setiap perubahan tercatat di Audit log.
    </p>

    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat pengaturan…"
    />
    <StateMessage
      v-else-if="page.state === 'error'"
      kind="error"
      message="Pengaturan tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <template v-else>
      <CompanyProfileSection />
      <section
        v-for="group in groups"
        :key="group.title"
        :aria-labelledby="`grup-${group.title}`"
        class="rounded-lg border border-garis bg-permukaan"
      >
        <h2
          :id="`grup-${group.title}`"
          class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
        >
          {{ group.title }}
        </h2>
        <ul class="divide-y divide-garis">
          <li
            v-for="key in group.keys"
            :key="key"
            class="grid gap-3 px-4 py-4 md:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-8"
          >
            <div class="flex flex-col gap-1">
              <span
                :id="`label-${key}`"
                class="text-base font-medium text-teks"
              >{{ META[key]?.label ?? key }}</span>
              <span class="text-sm text-teks-lembut">{{ byKey[key].description }}</span>
              <span
                v-if="byKey[key].perPerusahaan === false"
                class="text-sm font-medium text-teks"
              >Berlaku untuk semua perusahaan</span>
              <span
                v-if="byKey[key].updatedAt"
                class="text-xs tabular-nums text-teks-samar"
              >Diubah {{ formatDateTime(byKey[key].updatedAt) }}</span>
            </div>
            <form
              class="flex flex-col gap-3"
              novalidate
              @submit.prevent="save(byKey[key])"
            >
              <div
                v-if="META[key]?.kind === 'number'"
                class="flex items-center gap-2"
              >
                <div class="w-32">
                  <TextInput
                    :id="`f-${key}`"
                    v-model="drafts[key]"
                    type="number"
                    inputmode="numeric"
                    class="text-right tabular-nums"
                    :aria-labelledby="`label-${key}`"
                    :invalid="Boolean(errors[key])"
                  />
                </div>
                <span
                  v-if="META[key].suffix"
                  class="text-sm text-teks-lembut"
                >{{ META[key].suffix }}</span>
              </div>
              <TextArea
                v-else-if="META[key]?.kind === 'lines'"
                :id="`f-${key}`"
                v-model="drafts[key]"
                :rows="5"
                :aria-labelledby="`label-${key}`"
                :invalid="Boolean(errors[key])"
              />
              <TextInput
                v-else-if="['text', 'numberList'].includes(META[key]?.kind)"
                :id="`f-${key}`"
                v-model="drafts[key]"
                :class="{ 'font-mono': META[key].mono }"
                :aria-labelledby="`label-${key}`"
                :invalid="Boolean(errors[key])"
              />
              <div
                v-else-if="META[key]?.kind === 'documents'"
                class="flex flex-col gap-2"
              >
                <div
                  v-for="(label, doc) in DOCS"
                  :key="doc"
                  class="grid items-center gap-2 sm:grid-cols-[1fr_12rem]"
                >
                  <label
                    :for="`f-${key}-${doc}`"
                    class="text-sm text-teks"
                  >{{ label }}</label>
                  <SelectInput
                    :id="`f-${key}-${doc}`"
                    v-model="drafts[key][doc]"
                    :options="[{ value: 'wajib', label: 'Wajib' }, { value: 'opsional', label: 'Opsional' }, { value: 'tidak', label: 'Tidak diminta' }]"
                  />
                </div>
              </div>
              <fieldset
                v-else-if="META[key]?.kind === 'mimes'"
                class="flex flex-wrap gap-x-6"
                :aria-labelledby="`label-${key}`"
              >
                <label
                  v-for="(label, mime) in MIMES"
                  :key="mime"
                  class="flex min-h-11 items-center gap-2 text-base text-teks"
                >
                  <input
                    v-model="drafts[key][mime]"
                    type="checkbox"
                    class="size-4 rounded-sm accent-tautan"
                  >
                  {{ label }}
                </label>
              </fieldset>
              <div
                v-else-if="META[key]?.kind === 'object'"
                class="grid gap-3 sm:grid-cols-2"
              >
                <BaseField
                  v-for="(label, field) in META[key].fields"
                  :key="field"
                  v-slot="f"
                  :label="label"
                >
                  <TextInput
                    :id="f.id"
                    v-model="drafts[key][field]"
                    :described-by="f.describedBy"
                  />
                </BaseField>
              </div>
              <TextArea
                v-else
                :id="`f-${key}`"
                v-model="drafts[key]"
                class="font-mono"
                :rows="3"
                :aria-labelledby="`label-${key}`"
              />
              <p
                v-if="META[key]?.hint"
                class="text-sm text-teks-lembut"
              >
                {{ META[key].hint }}
              </p>
              <p
                v-if="errors[key]"
                class="text-sm text-bahaya"
                role="alert"
              >
                {{ errors[key] }}
              </p>
              <BaseButton
                type="submit"
                variant="secondary"
                class="self-start"
                :disabled="!changed(byKey[key])"
                :loading="saving === key"
                loading-text="Menyimpan…"
              >
                Simpan
              </BaseButton>
            </form>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
