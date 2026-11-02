<script setup>
import { computed, reactive, ref, useId, watch } from 'vue';
import { createRequest, getRequest, submitRequest, updateRequest } from '../../api/requests';
import { listMajors, listWorkshops } from '../../api/references';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Formulir ajukan/ubah kebutuhan Divisi. `saved` dipancarkan setiap kali pengajuan tersimpan, juga saat draft
// tersimpan tetapi pengajuan ke HRD ditolak karena belum lengkap, supaya halaman pemanggil memuat ulang datanya.
const props = defineProps({ requestId: { type: Number, default: null } });
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['saved']);

const auth = useAuthStore();
const toast = useToastStore();
const formId = useId();
const dialog = ref(null);

const currentId = ref(null);
const page = ref({ state: 'loading', message: '' });
const workshops = ref([]);
const majors = ref([]);
const reviewNote = ref('');

const blank = () => ({
  workshopId: null, jenis: 'rutin', jumlah: '1', periodeMulai: '', periodeSelesai: '', majorIds: [], alasan: '', persyaratan: '', batasPendaftaran: '',
});
const form = reactive(blank());
const snapshot = ref('');
const dirty = computed(() => page.value.state === 'ready' && JSON.stringify(form) !== snapshot.value);

const errors = ref({});
const formError = ref('');
const saving = ref(null);

async function load() {
  currentId.value = props.requestId;
  errors.value = {};
  formError.value = '';
  reviewNote.value = '';
  Object.assign(form, blank());
  page.value = { state: 'loading', message: '' };
  try {
    const [ws, mj] = await Promise.all([
      listWorkshops({ divisionId: auth.user.division?.id }),
      listMajors(),
    ]);
    workshops.value = ws.items.map((w) => ({ value: w.id, label: w.name }));
    majors.value = mj.items;
    if (currentId.value) {
      const request = await getRequest(currentId.value);
      if (!['draft', 'perlu_revisi'].includes(request.status)) {
        page.value = { state: 'locked', message: 'Pengajuan ini sudah diproses HRD dan tidak bisa diubah lagi.' };
        return;
      }
      reviewNote.value = request.status === 'perlu_revisi' ? request.reviewNote : '';
      Object.assign(form, {
        workshopId: request.workshopId, jenis: request.jenis, jumlah: String(request.jumlah),
        periodeMulai: request.periodeMulai ?? '', periodeSelesai: request.periodeSelesai ?? '',
        majorIds: request.majors.map((m) => m.id), alasan: request.alasan ?? '', persyaratan: request.persyaratan ?? '',
        batasPendaftaran: request.batasPendaftaran ?? '',
      });
    }
    snapshot.value = JSON.stringify(form);
    page.value = { state: 'ready', message: '' };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', message: error.message };
  }
}
watch(open, (value) => { if (value) load(); }, { immediate: true });

const fieldIds = {
  workshopId: 'f-workshop', jenis: 'f-jenis-rutin', jumlah: 'f-jumlah', periodeMulai: 'f-mulai', periodeSelesai: 'f-selesai',
  majorIds: 'f-jurusan', alasan: 'f-alasan', persyaratan: 'f-persyaratan', batasPendaftaran: 'f-batas',
};
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: fieldIds[field] ?? 'f-jumlah', message })));

const payload = () => ({
  workshopId: form.workshopId || null,
  jenis: form.jenis,
  jumlah: Number(form.jumlah),
  periodeMulai: form.periodeMulai || null,
  periodeSelesai: form.periodeSelesai || null,
  majorIds: form.majorIds,
  alasan: form.alasan,
  persyaratan: form.persyaratan,
  batasPendaftaran: form.batasPendaftaran || null,
});

// "Ajukan ke HRD" menyimpan dulu, lalu mengajukan. Jika pengajuan ditolak karena belum lengkap, draft tetap tersimpan.
async function save(andSubmit) {
  errors.value = {};
  formError.value = '';
  saving.value = andSubmit ? 'submit' : 'draft';
  let persisted = false;
  try {
    if (currentId.value) await updateRequest(currentId.value, payload());
    else currentId.value = (await createRequest(payload())).id;
    persisted = true;
    snapshot.value = JSON.stringify(form);
    if (andSubmit) {
      const submitted = await submitRequest(currentId.value);
      toast.success(`Pengajuan ${submitted.nomor} dikirim ke HRD.`);
    } else {
      toast.success('Draft pengajuan disimpan.');
    }
    open.value = false;
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = null;
    if (persisted) emit('saved', currentId.value);
  }
}
</script>

<template>
  <BaseDialog
    ref="dialog"
    v-model:open="open"
    size="lg"
    :dirty="dirty"
    :title="requestId ? 'Ubah pengajuan kebutuhan' : 'Ajukan kebutuhan PKL'"
  >
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat formulir pengajuan…"
    />
    <StateMessage
      v-else-if="page.state !== 'ready'"
      :kind="page.state === 'error' ? 'error' : 'empty'"
      :message="page.state === 'missing' ? 'Pengajuan tidak ditemukan.' : page.state === 'locked' ? page.message : 'Formulir tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
    >
      <BaseButton
        v-if="page.state === 'error'"
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>

    <form
      v-else
      :id="formId"
      class="flex flex-col gap-8"
      novalidate
      @submit.prevent="save(true)"
    >
      <InlineAlert
        v-if="reviewNote"
        tone="warn"
        title="Catatan revisi dari HRD"
      >
        <p class="whitespace-pre-line">
          {{ reviewNote }}
        </p>
      </InlineAlert>
      <ErrorSummary :errors="summary" />
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>

      <section class="flex flex-col gap-4">
        <div>
          <h3 class="text-lg font-semibold">
            Penempatan
          </h3>
          <p class="text-base text-teks-lembut">
            Divisi {{ auth.user.division?.name }}
          </p>
        </div>
        <BaseField
          id="f-workshop"
          v-slot="field"
          label="Workshop"
          optional
          hint="Kosongkan jika peserta bisa ditempatkan di workshop mana pun di divisi ini."
          :error="errors.workshopId"
        >
          <SelectInput
            :id="field.id"
            v-model="form.workshopId"
            :options="[{ value: null, label: 'Semua workshop' }, ...workshops]"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <fieldset class="flex flex-col gap-1">
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Jenis kebutuhan
          </legend>
          <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
            <input
              id="f-jenis-rutin"
              v-model="form.jenis"
              type="radio"
              value="rutin"
              class="mt-1 size-4 accent-primer"
            >
            <span>Rutin <span class="block text-sm text-teks-lembut">Kebutuhan berulang. PIC diingatkan 14 hari sebelum peserta selesai agar pengganti direkrut tepat waktu.</span></span>
          </label>
          <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
            <input
              v-model="form.jenis"
              type="radio"
              value="tambahan"
              class="mt-1 size-4 accent-primer"
            >
            <span>Tambahan <span class="block text-sm text-teks-lembut">Kebutuhan sekali waktu, tanpa pengingat.</span></span>
          </label>
        </fieldset>
        <BaseField
          id="f-jumlah"
          v-slot="field"
          label="Jumlah peserta"
          :error="errors.jumlah"
        >
          <TextInput
            :id="field.id"
            v-model="form.jumlah"
            type="number"
            inputmode="numeric"
            min="1"
            class="tabular-nums md:w-40"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="grid gap-4 md:grid-cols-2">
          <BaseField
            id="f-mulai"
            v-slot="field"
            label="Tanggal mulai PKL"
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
            id="f-selesai"
            v-slot="field"
            label="Tanggal selesai PKL"
            :error="errors.periodeSelesai"
          >
            <TextInput
              :id="field.id"
              v-model="form.periodeSelesai"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
      </section>

      <section class="flex flex-col gap-4 border-t border-garis pt-8">
        <h3 class="text-lg font-semibold">
          Jurusan dan persyaratan
        </h3>
        <fieldset
          id="f-jurusan"
          tabindex="-1"
          :aria-describedby="errors.majorIds ? 'f-jurusan-error' : undefined"
        >
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Jurusan yang dibutuhkan
          </legend>
          <p
            v-if="!majors.length"
            class="text-base text-teks-lembut"
          >
            Belum ada data jurusan. Minta HRD menambahkannya di menu Referensi.
          </p>
          <div class="grid gap-x-6 sm:grid-cols-2">
            <label
              v-for="major in majors"
              :key="major.id"
              class="flex min-h-11 items-center gap-3 text-base text-teks"
            >
              <input
                v-model="form.majorIds"
                type="checkbox"
                :value="major.id"
                class="size-4 rounded-sm accent-primer"
              >
              {{ major.name }}
            </label>
          </div>
          <p
            v-if="errors.majorIds"
            id="f-jurusan-error"
            class="mt-1 text-sm text-bahaya"
          >
            {{ errors.majorIds }}
          </p>
        </fieldset>
        <BaseField
          id="f-alasan"
          v-slot="field"
          label="Alasan kebutuhan"
          hint="Hanya dibaca HRD, tidak tampil di portal publik."
          :error="errors.alasan"
        >
          <TextArea
            :id="field.id"
            v-model="form.alasan"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          id="f-persyaratan"
          v-slot="field"
          label="Persyaratan peserta"
          optional
          hint="Tampil di portal kuota, misalnya kelas, keterampilan, atau dokumen yang perlu disiapkan."
          :error="errors.persyaratan"
        >
          <TextArea
            :id="field.id"
            v-model="form.persyaratan"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          id="f-batas"
          v-slot="field"
          label="Usulan batas pendaftaran"
          optional
          hint="HRD menetapkan batas akhirnya saat membuka kuota."
          :error="errors.batasPendaftaran"
        >
          <TextInput
            :id="field.id"
            v-model="form.batasPendaftaran"
            type="date"
            class="md:w-60"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </section>
    </form>

    <template
      v-if="page.state === 'ready'"
      #footer
    >
      <div class="grid grid-cols-2 gap-3 md:flex md:justify-end">
        <BaseButton
          variant="text"
          class="max-md:hidden"
          @click="dialog.requestClose()"
        >
          Batal
        </BaseButton>
        <BaseButton
          variant="secondary"
          :loading="saving === 'draft'"
          :disabled="Boolean(saving)"
          loading-text="Menyimpan…"
          @click="save(false)"
        >
          Simpan draft
        </BaseButton>
        <BaseButton
          type="submit"
          :form="formId"
          :loading="saving === 'submit'"
          :disabled="Boolean(saving)"
          loading-text="Mengajukan…"
        >
          Ajukan ke HRD
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
