<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { listLetterTemplates, listSettings, updateLetterTemplate, updateSetting } from '../../api/settings';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateTime } from '../../lib/format';
import { useToastStore } from '../../stores/toast';

// Pengaturan sistem untuk administrator (workflow bagian C): parameter cut-off, periode pengingat, dokumen, unggahan,
// masa berlaku tautan, format nomor, aspek penilaian, profil perusahaan, dan template surat. Setiap parameter disimpan
// sendiri-sendiri dan tercatat di Audit log; template surat disimpan sebagai versi baru.
const route = useRoute();
const router = useRouter();
const toast = useToastStore();
const tab = computed(() => (route.query.tab === 'template' ? 'template' : 'parameter'));

// Bentuk editor dan label per kunci; kunci yang tidak dikenal tampil sebagai teks JSON.
const GROUPS = [
  { title: 'Periode cut-off', keys: ['cutoff_start_day', 'cutoff_end_day'] },
  { title: 'Pengingat', keys: ['reminder_days_before_end', 'mou_reminder_days'] },
  { title: 'Penilaian dan sertifikat', keys: ['evaluation_aspects', 'certificate_number_format'] },
  { title: 'Dokumen dan unggahan', keys: ['participant_documents', 'upload_max_size_mb', 'upload_allowed_mimes'] },
  { title: 'Kuota dan data', keys: ['monthly_cap', 'data_retention_days'] },
  { title: 'Masa berlaku tautan', keys: ['reset_password_ttl_minutes', 'account_invite_ttl_hours', 'status_link_ttl_days', 'data_form_ttl_days'] },
  { title: 'Surat dan perusahaan', keys: ['letter_number_format', 'company_profile', 'hrd_contact'] },
];
const META = {
  cutoff_start_day: { label: 'Tanggal awal cut-off (bulan sebelumnya)', kind: 'number', suffix: 'tanggal' },
  cutoff_end_day: { label: 'Tanggal akhir cut-off', kind: 'number', suffix: 'tanggal' },
  reminder_days_before_end: { label: 'Pengingat sebelum PKL selesai', kind: 'number', suffix: 'hari' },
  mou_reminder_days: { label: 'Pengingat MOU sebelum berakhir', kind: 'numberList', hint: 'Pisahkan dengan koma, mis. 90, 60, 30.' },
  evaluation_aspects: { label: 'Aspek penilaian akhir', kind: 'lines', hint: 'Satu aspek per baris. Berlaku untuk penilaian berikutnya.' },
  certificate_number_format: { label: 'Format nomor sertifikat', kind: 'text', mono: true },
  participant_documents: { label: 'Dokumen peserta', kind: 'documents' },
  upload_max_size_mb: { label: 'Ukuran maksimal file', kind: 'number', suffix: 'MB' },
  upload_allowed_mimes: { label: 'Jenis file yang diterima', kind: 'mimes' },
  monthly_cap: { label: 'Batas peserta per bulan', kind: 'number', nullable: true, hint: 'Kosongkan bila tidak dibatasi.' },
  data_retention_days: { label: 'Masa simpan dokumen pribadi', kind: 'number', nullable: true, suffix: 'hari', hint: 'Kosongkan bila belum ditetapkan.' },
  reset_password_ttl_minutes: { label: 'Tautan atur ulang kata sandi', kind: 'number', suffix: 'menit' },
  account_invite_ttl_hours: { label: 'Tautan akun baru', kind: 'number', suffix: 'jam' },
  status_link_ttl_days: { label: 'Tautan cek status siswa', kind: 'number', suffix: 'hari' },
  data_form_ttl_days: { label: 'Tautan form data diri', kind: 'number', suffix: 'hari' },
  letter_number_format: { label: 'Format nomor surat', kind: 'text', mono: true },
  company_profile: {
    label: 'Profil perusahaan (kop surat dan sertifikat)', kind: 'object',
    fields: { name: 'Nama perusahaan', address: 'Alamat', city: 'Kota', mapsUrl: 'Tautan peta', signerName: 'Nama penanda tangan', signerTitle: 'Jabatan penanda tangan' },
  },
  hrd_contact: { label: 'Kontak HRD', kind: 'object', fields: { email: 'Email', phone: 'Telepon' } },
};
const DOCS = { kartu_pelajar: 'Kartu pelajar/KTM', kk: 'Kartu Keluarga', ktp: 'KTP', bpjs_tk: 'BPJS Ketenagakerjaan' };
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

// Template surat.
const templates = ref({ state: 'idle', items: [] });
const templateDrafts = reactive({});
const templateErrors = reactive({});
const LETTER_LABELS = { permohonan: 'Permohonan ke sekolah', balasan: 'Surat balasan', pengembalian: 'Pengembalian peserta', keterangan_pkl: 'Keterangan pelaksanaan PKL', perpanjangan: 'Perpanjangan PKL' };
async function loadTemplates() {
  templates.value = { state: 'loading', items: [] };
  try {
    const list = await listLetterTemplates();
    for (const t of list) templateDrafts[t.type] = { perihal: t.perihal, body: t.body };
    templates.value = { state: 'ready', items: list };
  } catch {
    templates.value = { state: 'error', items: [] };
  }
}
function switchTab(next) {
  router.replace({ query: next === 'template' ? { tab: 'template' } : {} });
  if (next === 'template' && templates.value.state === 'idle') loadTemplates();
}
onMounted(() => { if (tab.value === 'template') loadTemplates(); });
const templateChanged = (t) => templateDrafts[t.type] && (templateDrafts[t.type].perihal !== t.perihal || templateDrafts[t.type].body !== t.body);
async function saveTemplate(t) {
  templateErrors[t.type] = '';
  saving.value = `template-${t.type}`;
  try {
    const updated = await updateLetterTemplate(t.type, templateDrafts[t.type]);
    Object.assign(t, updated);
    toast.success(`Template ${LETTER_LABELS[t.type].toLowerCase()} disimpan sebagai versi ${updated.version}.`);
  } catch (error) {
    templateErrors[t.type] = error.details?.map((d) => d.message).join(' ') || error.message;
  } finally {
    saving.value = '';
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <p class="max-w-prose text-base text-teks-lembut">
      Parameter yang dipakai seluruh sistem dan template surat. Setiap perubahan tercatat di Audit log.
    </p>

    <div
      role="tablist"
      aria-label="Bagian pengaturan"
      class="flex gap-1 border-b border-garis"
    >
      <button
        v-for="t in [{ key: 'parameter', label: 'Parameter' }, { key: 'template', label: 'Template surat' }]"
        :key="t.key"
        type="button"
        role="tab"
        :aria-selected="tab === t.key ? 'true' : 'false'"
        class="-mb-px inline-flex h-11 items-center border-b-2 px-4 text-sm font-medium"
        :class="tab === t.key ? 'border-primer text-primer' : 'border-transparent text-teks-lembut hover:text-teks'"
        @click="switchTab(t.key)"
      >
        {{ t.label }}
      </button>
    </div>

    <template v-if="tab === 'parameter'">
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
      <section
        v-for="group in groups"
        v-else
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
                    class="size-4 rounded-sm accent-primer"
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

    <template v-else>
      <StateMessage
        v-if="templates.state === 'loading' || templates.state === 'idle'"
        kind="loading"
        message="Memuat template surat…"
      />
      <StateMessage
        v-else-if="templates.state === 'error'"
        kind="error"
        message="Template surat tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="loadTemplates"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
      <template v-else>
        <InlineAlert tone="info">
          Paragraf dipisah satu baris kosong. Baris <span class="font-mono">{{ '{' + '{tabel_peserta}' + '}' }}</span> diganti tabel data peserta. Surat yang sudah terbit tidak berubah; template baru dipakai untuk surat berikutnya.
        </InlineAlert>
        <section
          v-for="t in templates.items"
          :key="t.type"
          :aria-labelledby="`tpl-${t.type}`"
          class="rounded-lg border border-garis bg-permukaan"
        >
          <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-garis px-4 py-3 md:px-6">
            <h2
              :id="`tpl-${t.type}`"
              class="text-lg font-semibold"
            >
              {{ LETTER_LABELS[t.type] }}
            </h2>
            <span class="text-sm tabular-nums text-teks-lembut">{{ t.bawaan ? 'Template bawaan' : `Versi ${t.version}, diubah ${formatDateTime(t.updatedAt)}` }}</span>
          </div>
          <form
            class="flex flex-col gap-4 px-4 py-4 md:px-6"
            novalidate
            @submit.prevent="saveTemplate(t)"
          >
            <BaseField
              v-slot="field"
              label="Perihal"
            >
              <TextInput
                :id="field.id"
                v-model="templateDrafts[t.type].perihal"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              v-slot="field"
              label="Isi surat"
              :hint="`Variabel yang tersedia: ${t.variables.map((v) => `{{${v}}}`).join(', ')}`"
              :error="templateErrors[t.type]"
            >
              <TextArea
                :id="field.id"
                v-model="templateDrafts[t.type].body"
                :rows="12"
                class="font-mono text-sm"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseButton
              type="submit"
              variant="secondary"
              class="self-start"
              :disabled="!templateChanged(t)"
              :loading="saving === `template-${t.type}`"
              loading-text="Menyimpan…"
            >
              Simpan sebagai versi baru
            </BaseButton>
          </form>
        </section>
      </template>
    </template>
  </div>
</template>
