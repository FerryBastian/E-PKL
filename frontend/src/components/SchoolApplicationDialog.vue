<script setup>
import { useErrorReset } from '../lib/use-error-reset';
import { computed, reactive, ref, useId, watch } from 'vue';
import { createApplication } from '../api/applications';
import { getInstitution } from '../api/my';
import { listQuotas } from '../api/public';
import { listMajors } from '../api/references';
import BaseButton from './BaseButton.vue';
import BaseDialog from './BaseDialog.vue';
import BaseField from './BaseField.vue';
import ErrorSummary from './ErrorSummary.vue';
import FileField from './FileField.vue';
import InlineAlert from './InlineAlert.vue';
import SelectInput from './SelectInput.vue';
import StateMessage from './StateMessage.vue';
import TextInput from './TextInput.vue';
import { formatDateLong, formatPeriod } from '../lib/format';
import { useAuthStore } from '../stores/auth';
import { useToastStore } from '../stores/toast';

// Pendaftaran PKL oleh instansi (instruksi bagian 4): akun pemohon mendaftarkan banyak siswa dari instansi yang
// ditautkan ke akunnya, dengan satu surat resmi. Instansi tanpa MOU aktif tetap bisa mendaftar dan siswanya bisa
// diterima; MOU wajib dilengkapi setelah siswa bergabung (keputusan klien 2026-11-11). Formulir dikosongkan setiap kali dibuka; `presetQuota` memilihkan kuota dari lowongan.
const props = defineProps({ presetQuota: { type: Number, default: null } });
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['saved']);

const auth = useAuthStore();
const toast = useToastStore();
const formId = useId();
const dialog = ref(null);

const quotas = ref({ state: 'loading', items: [], school: null });
const allMajors = ref([]);
// Lowongan kedua perusahaan tampil bersama, jadi labelnya diawali nama perusahaan (docs/multi-perusahaan.md).
const quotaLabel = (q) => `${q.company ? `${q.company.namaSingkat}: ` : ''}${q.division.name}${q.workshop ? `, ${q.workshop.name}` : ''} (${q.majors.map((m) => m.name).join(', ')})`;
const quotaOptions = computed(() => quotas.value.items.map((q) => ({ value: q.id, label: quotaLabel(q) })));

// `key` hanya untuk v-for; tidak dikirim ke API.
let nextKey = 1;
const blankStudent = () => ({ key: nextKey++, nama: '', majorId: null, nisnNim: '', email: '', phone: '' });
const blank = () => ({
  requestId: null, contactName: auth.user?.name ?? '', contactEmail: auth.user?.email ?? '', contactPhone: '', suratFileId: null, students: [blankStudent()],
});
const form = reactive(blank());
const snapshot = ref('');
const dirty = computed(() => quotas.value.state === 'ready' && JSON.stringify(form) !== snapshot.value);

const selected = computed(() => quotas.value.items.find((q) => q.id === form.requestId) ?? null);
// Semua jurusan boleh didaftarkan ke semua program (permintaan klien 2026-11-20). Jurusan utama program tampil di
// kelompok teratas, jurusan lain di bawahnya; sebelum program dipilih semua jurusan tampil tanpa kelompok.
const toOption = (m) => ({ value: m.id, label: m.name });
const majorOptions = computed(() => {
  const main = selected.value?.majors ?? [];
  if (!main.length) return allMajors.value.map(toOption);
  const mainIds = new Set(main.map((m) => m.id));
  return [
    { group: 'Jurusan utama program ini', options: main.map(toOption) },
    { group: 'Jurusan lain', options: allMajors.value.filter((m) => !mainIds.has(m.id)).map(toOption) },
  ];
});

const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const saving = ref(false);

async function load() {
  Object.assign(form, blank());
  errors.value = {};
  formError.value = '';
  quotas.value = { state: 'loading', items: [], school: null };
  try {
    const [{ items }, { school }, majors] = await Promise.all([listQuotas({ limit: 50 }), getInstitution(), listMajors({ sort: 'name' })]);
    allMajors.value = majors.items;
    if (items.some((q) => q.id === props.presetQuota)) form.requestId = props.presetQuota;
    snapshot.value = JSON.stringify(form);
    quotas.value = { state: 'ready', items, school };
  } catch {
    quotas.value = { state: 'error', items: [], school: null };
  }
}
watch(open, (value) => { if (value) load(); }, { immediate: true });

function addStudent() {
  form.students.push(blankStudent());
}
function removeStudent(index) {
  form.students.splice(index, 1);
}

const fieldId = (field) => {
  const match = field.match(/^students\.(\d+)\.(\w+)$/);
  if (match) return `s-${match[1]}-${match[2]}`;
  return { requestId: 'a-kuota', contactName: 'a-nama', contactEmail: 'a-email', contactPhone: 'a-hp', suratFileId: 'a-surat', students: 'a-siswa' }[field] ?? 'a-kuota';
};
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => {
  const match = field.match(/^students\.(\d+)\./);
  return { id: fieldId(field), message: match ? `Siswa ${Number(match[1]) + 1}: ${message}` : message };
}));

async function submit() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    const { data, message } = await createApplication({
      requestId: form.requestId,
      contactName: form.contactName,
      contactEmail: form.contactEmail,
      contactPhone: form.contactPhone,
      suratFileId: form.suratFileId,
      students: form.students.map(({ nama, majorId, nisnNim, email, phone }) => ({ nama, majorId, nisnNim, email, phone })),
    });
    toast.success(data.mouAktif ? message : `${message} MOU dengan perusahaan tetap wajib dilengkapi setelah siswa bergabung.`);
    emit('saved', data.id);
    open.value = false;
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
    ref="dialog"
    v-model:open="open"
    size="lg"
    :dirty="dirty"
    title="Daftarkan siswa"
  >
    <StateMessage
      v-if="quotas.state === 'loading'"
      kind="loading"
      message="Memuat program PKL yang dibuka…"
    />
    <StateMessage
      v-else-if="quotas.state === 'error'"
      kind="error"
      message="Daftar program PKL tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <StateMessage
      v-else-if="!quotas.items.length"
      kind="empty"
      message="Belum ada program PKL yang dibuka. Daftar ini diperbarui saat HRD membuka program PKL baru."
    />

    <form
      v-else
      :id="formId"
      class="flex flex-col gap-8"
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

      <!-- Mulai 1024px kuota dan pemohon berdampingan; daftar siswa yang bisa bertambah ada di bawah selebar dialog. -->
      <div class="grid gap-8 lg:grid-cols-2">
        <section class="flex flex-col gap-4">
          <h3 class="text-lg font-semibold">
            Program PKL dan instansi
          </h3>
          <div class="grid gap-4 md:grid-cols-2 md:gap-8 lg:grid-cols-1 lg:gap-4">
            <div class="flex flex-col gap-4">
              <BaseField
                id="a-kuota"
                v-slot="field"
                label="Program PKL yang dipilih"
                :error="errors.requestId"
              >
                <SelectInput
                  :id="field.id"
                  v-model="form.requestId"
                  :options="quotaOptions"
                  placeholder="Pilih program PKL"
                  :invalid="field.invalid"
                  :described-by="field.describedBy"
                />
              </BaseField>
              <dl
                v-if="selected"
                class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[9rem_1fr]"
              >
                <!-- Pilihan program bisa terpotong di bagian jurusan, padahal hanya jurusan yang membedakan dua program bernama
                     sama (audit 2026-11-19); jurusannya ditulis utuh di sini. -->
                <dt class="text-teks-lembut">
                  Jurusan utama
                </dt>
                <dd class="text-teks">
                  {{ selected.majors.map((m) => m.name).join(', ') }}. Jurusan lain tetap bisa didaftarkan.
                </dd>
                <dt class="text-teks-lembut">
                  Periode PKL
                </dt>
                <dd class="tabular-nums text-teks">
                  {{ formatPeriod(selected.periodeMulai, selected.periodeSelesai) }}
                </dd>
                <dt class="text-teks-lembut">
                  Daftar sampai
                </dt>
                <dd class="tabular-nums text-teks">
                  {{ formatDateLong(selected.batasPendaftaran) }}
                </dd>
                <dt class="text-teks-lembut">
                  Sisa kuota
                </dt>
                <dd class="tabular-nums text-teks">
                  {{ selected.sisa }} dari {{ selected.jumlah }}. Jumlah siswa yang diajukan boleh lebih banyak; HRD menyeleksi.
                </dd>
              </dl>
            </div>
            <div
              v-if="quotas.school"
              class="flex flex-col gap-2"
            >
              <p class="text-sm text-teks-lembut">
                Instansi pemohon
              </p>
              <p class="text-base font-medium text-teks">
                {{ [quotas.school.name, quotas.school.city].filter(Boolean).join(', ') }}
              </p>
              <InlineAlert
                v-if="!quotas.school.mouAktif"
                tone="info"
              >
                Instansi Anda belum memiliki MOU aktif dengan perusahaan. Pengajuan tetap diproses dan siswa bisa diterima, tetapi MOU wajib dilengkapi setelah siswa bergabung. Unggah MOU di halaman Identitas instansi.
              </InlineAlert>
            </div>
          </div>
        </section>
        <section class="flex flex-col gap-4 border-t border-garis pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <h3 class="text-lg font-semibold">
            Pemohon dan surat pengajuan
          </h3>
          <div class="grid gap-4 md:grid-cols-2">
            <BaseField
              id="a-nama"
              v-slot="field"
              label="Nama pemohon"
              :error="errors.contactName"
            >
              <TextInput
                :id="field.id"
                v-model="form.contactName"
                autocomplete="name"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              id="a-hp"
              v-slot="field"
              label="HP atau WhatsApp pemohon"
              :error="errors.contactPhone"
            >
              <TextInput
                :id="field.id"
                v-model="form.contactPhone"
                type="tel"
                inputmode="tel"
                autocomplete="tel"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              id="a-email"
              v-slot="field"
              class="md:col-span-2"
              label="Email pemohon"
              hint="Surat balasan dan hasil seleksi dikirim ke email ini."
              :error="errors.contactEmail"
            >
              <TextInput
                :id="field.id"
                v-model="form.contactEmail"
                type="email"
                inputmode="email"
                autocomplete="email"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
          <p class="max-w-prose text-sm text-teks-lembut">
            Unggah surat bertanda tangan pihak sekolah atau kampus. HRD menilai keabsahan pengajuan dari surat ini.
          </p>
          <div id="a-surat">
            <FileField
              v-model="form.suratFileId"
              label="Surat pengajuan resmi dari sekolah"
              category="surat_pengajuan"
              :error="errors.suratFileId"
            />
          </div>
        </section>
      </div>

      <section
        id="a-siswa"
        tabindex="-1"
        class="flex flex-col gap-4 border-t border-garis pt-8"
      >
        <h3 class="text-lg font-semibold">
          Siswa yang diajukan
        </h3>
        <p
          v-if="!selected"
          class="text-base text-teks-lembut"
        >
          Pilih program PKL dulu supaya jurusan utamanya tampil paling atas di pilihan jurusan.
        </p>
        <fieldset
          v-for="(student, i) in form.students"
          :key="student.key"
          class="flex flex-col gap-4 rounded-lg border border-garis p-4"
        >
          <legend class="sr-only">
            Siswa {{ i + 1 }}
          </legend>
          <div class="flex items-center justify-between gap-3">
            <span class="font-medium text-teks">Siswa {{ i + 1 }}</span>
            <BaseButton
              v-if="form.students.length > 1"
              variant="danger-soft"
              :aria-label="`Hapus siswa ${i + 1}`"
              @click="removeStudent(i)"
            >
              Hapus
            </BaseButton>
          </div>
          <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <BaseField
              :id="`s-${i}-nama`"
              v-slot="field"
              label="Nama lengkap"
              :error="errors[`students.${i}.nama`]"
            >
              <TextInput
                :id="field.id"
                v-model="student.nama"
                autocomplete="off"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              :id="`s-${i}-majorId`"
              v-slot="field"
              label="Jurusan"
              :error="errors[`students.${i}.majorId`]"
            >
              <SelectInput
                :id="field.id"
                v-model="student.majorId"
                :options="majorOptions"
                placeholder="Pilih jurusan"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              :id="`s-${i}-nisnNim`"
              v-slot="field"
              label="NISN atau NIM"
              :error="errors[`students.${i}.nisnNim`]"
            >
              <TextInput
                :id="field.id"
                v-model="student.nisnNim"
                inputmode="numeric"
                autocomplete="off"
                class="font-mono"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              :id="`s-${i}-phone`"
              v-slot="field"
              label="Nomor HP atau WhatsApp"
              :error="errors[`students.${i}.phone`]"
            >
              <TextInput
                :id="field.id"
                v-model="student.phone"
                type="tel"
                inputmode="tel"
                autocomplete="off"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              :id="`s-${i}-email`"
              v-slot="field"
              class="md:col-span-2"
              label="Email aktif siswa"
              hint="Undangan interview dan tautan cek status dikirim ke email ini."
              :error="errors[`students.${i}.email`]"
            >
              <TextInput
                :id="field.id"
                v-model="student.email"
                type="email"
                inputmode="email"
                autocomplete="off"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
        </fieldset>
        <BaseButton
          variant="secondary"
          class="self-start max-sm:w-full"
          @click="addStudent"
        >
          Tambah siswa
        </BaseButton>
      </section>
    </form>

    <template
      v-if="quotas.state === 'ready' && quotas.items.length"
      #footer
    >
      <div class="flex items-center justify-end gap-3">
        <span class="mr-auto text-sm tabular-nums text-teks-lembut">{{ form.students.length }} siswa</span>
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
          loading-text="Mengirim pengajuan…"
        >
          Kirim pengajuan
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
