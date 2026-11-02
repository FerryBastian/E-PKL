<script setup>
import { computed, reactive, ref, useId, watch } from 'vue';
import { createApplication } from '../../api/applications';
import { listQuotas } from '../../api/public';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import FileField from '../../components/FileField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateLong, formatPeriod } from '../../lib/format';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Pengajuan sekolah: satu kuota, banyak siswa, satu surat pengajuan. Formulir dikosongkan setiap kali dibuka;
// `presetQuota` memilihkan kuota dari tombol Daftarkan siswa di portal kuota.
const props = defineProps({ presetQuota: { type: Number, default: null } });
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['saved']);

const auth = useAuthStore();
const toast = useToastStore();
const formId = useId();
const dialog = ref(null);

const quotas = ref({ state: 'loading', items: [] });
const quotaLabel = (q) => `${q.division.name}${q.workshop ? `, ${q.workshop.name}` : ''} (${q.majors.map((m) => m.name).join(', ')})`;
const quotaOptions = computed(() => quotas.value.items.map((q) => ({ value: q.id, label: quotaLabel(q) })));

// `key` hanya untuk v-for; tidak dikirim ke API.
let nextKey = 1;
const blankStudent = () => ({ key: nextKey++, nama: '', majorId: null, nisnNim: '', email: '', phone: '' });
const blank = () => ({
  requestId: null, contactName: auth.user.name, contactEmail: auth.user.email, contactPhone: '', suratFileId: null, students: [blankStudent()],
});
const form = reactive(blank());
const snapshot = ref('');
const dirty = computed(() => quotas.value.state === 'ready' && JSON.stringify(form) !== snapshot.value);

const selected = computed(() => quotas.value.items.find((q) => q.id === form.requestId) ?? null);
const majorOptions = computed(() => selected.value?.majors.map((m) => ({ value: m.id, label: m.name })) ?? []);

const errors = ref({});
const formError = ref('');
const saving = ref(false);

async function load() {
  Object.assign(form, blank());
  errors.value = {};
  formError.value = '';
  quotas.value = { state: 'loading', items: [] };
  try {
    const items = (await listQuotas({ limit: 50 })).items;
    if (items.some((q) => q.id === props.presetQuota)) form.requestId = props.presetQuota;
    snapshot.value = JSON.stringify(form);
    quotas.value = { state: 'ready', items };
  } catch {
    quotas.value = { state: 'error', items: [] };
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
    toast.success(message);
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
      message="Memuat kuota yang dibuka…"
    />
    <StateMessage
      v-else-if="quotas.state === 'error'"
      kind="error"
      message="Daftar kuota tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
      message="Belum ada kuota PKL yang dibuka. Halaman kuota diperbarui saat HRD membuka kuota baru."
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

      <section class="flex flex-col gap-4">
        <h3 class="text-lg font-semibold">
          Kuota
        </h3>
        <BaseField
          id="a-kuota"
          v-slot="field"
          label="Kuota yang dipilih"
          :error="errors.requestId"
        >
          <SelectInput
            :id="field.id"
            v-model="form.requestId"
            :options="quotaOptions"
            placeholder="Pilih kuota"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <dl
          v-if="selected"
          class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[9rem_1fr]"
        >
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
      </section>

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
          Pilih kuota dulu supaya pilihan jurusan sesuai kuota.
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
              variant="text"
              :aria-label="`Hapus siswa ${i + 1}`"
              @click="removeStudent(i)"
            >
              Hapus
            </BaseButton>
          </div>
          <div class="grid gap-4 md:grid-cols-2">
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
          </div>
          <BaseField
            :id="`s-${i}-email`"
            v-slot="field"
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
        </fieldset>
        <BaseButton
          variant="secondary"
          class="self-start max-sm:w-full"
          @click="addStudent"
        >
          Tambah siswa
        </BaseButton>
      </section>

      <section class="flex flex-col gap-4 border-t border-garis pt-8">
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
            label="Nomor HP atau WhatsApp pemohon"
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
        </div>
        <BaseField
          id="a-email"
          v-slot="field"
          label="Email pemohon"
          hint="Bukti penerimaan pengajuan dikirim ke email ini."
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
        <div id="a-surat">
          <FileField
            v-model="form.suratFileId"
            label="Surat pengajuan resmi dari sekolah"
            category="surat_pengajuan"
            :error="errors.suratFileId"
          />
        </div>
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
