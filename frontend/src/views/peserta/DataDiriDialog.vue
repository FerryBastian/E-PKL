<script setup>
import { computed, reactive, watch } from 'vue';
import * as participantsApi from '../../api/participants';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';

// HRD melengkapi data diri peserta (permintaan klien 2026-11-10): isian persis kolom sheet DATA DIRI PKL, dikelompokkan
// seperti sheet. Hanya isian yang berubah yang dikirim; mengosongkan isian menghapus datanya. NIK dan rekening disimpan
// terenkripsi oleh server dan tercatat tersamar di riwayat.
const props = defineProps({ participant: { type: Object, required: true } });
const emit = defineEmits(['saved']);
const open = defineModel('open', { type: Boolean, default: false });

const GROUPS = [
  {
    title: 'Data BPJS',
    fields: [
      { key: 'nik', label: 'NIK', inputmode: 'numeric', hint: '16 angka sesuai KTP/KK.' },
      { key: 'namaKtp', label: 'Nama (sesuai KTP/KK)' },
      { key: 'tanggalLahir', label: 'Tanggal lahir', type: 'date' },
      { key: 'phone', label: 'Nomor HP', type: 'tel', inputmode: 'tel' },
      { key: 'email', label: 'Email', type: 'email' },
    ],
  },
  {
    title: 'Uang saku',
    fields: [
      { key: 'noRekening', label: 'No rekening', inputmode: 'numeric', hint: 'Angka saja, tanpa spasi atau tanda.' },
      { key: 'bankName', label: 'Bank' },
      { key: 'namaPemilikRekening', label: 'A.n' },
    ],
  },
  { title: 'Identitas sertifikat', fields: [{ key: 'nisnNim', label: 'NISN' }] },
  {
    title: 'Kontak darurat',
    fields: [
      { key: 'alamat', label: 'Alamat', multiline: true },
      { key: 'phoneWali', label: 'Nomor HP ortu', type: 'tel', inputmode: 'tel' },
    ],
  },
];
const KEYS = GROUPS.flatMap((g) => g.fields.map((f) => f.key));

const form = reactive({ values: {}, errors: {}, error: '', saving: false });
const original = (key) => props.participant[key] ?? '';
const changes = computed(() => Object.fromEntries(KEYS.filter((k) => (form.values[k] ?? '').trim() !== String(original(k)).trim()).map((k) => [k, (form.values[k] ?? '').trim()])));
const dirty = computed(() => Object.keys(changes.value).length > 0);

watch(open, (value) => {
  if (!value) return;
  form.values = Object.fromEntries(KEYS.map((k) => [k, String(original(k))]));
  form.errors = {};
  form.error = '';
});

async function save() {
  form.errors = {};
  form.error = '';
  if (!dirty.value) {
    open.value = false;
    return;
  }
  form.saving = true;
  try {
    const updated = await participantsApi.updateParticipant(props.participant.id, changes.value);
    emit('saved', updated);
    open.value = false;
  } catch (error) {
    if (error.details?.length) form.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    form.error = error.details?.length ? 'Periksa isian yang ditandai.' : error.message;
  } finally {
    form.saving = false;
  }
}
</script>

<template>
  <BaseDialog
    v-model:open="open"
    title="Ubah data diri"
    size="lg"
    :dirty="dirty && !form.saving"
  >
    <form
      id="form-data-diri"
      class="flex flex-col gap-6"
      novalidate
      @submit.prevent="save"
    >
      <InlineAlert
        v-if="form.error"
        tone="bahaya"
      >
        {{ form.error }}
      </InlineAlert>
      <!-- Dua kolom mulai 1024px: Data BPJS di kiri, Uang saku, Identitas sertifikat, dan Kontak darurat di kanan. -->
      <div class="grid gap-6 lg:grid-cols-2 lg:gap-x-8">
        <div
          v-for="(chunk, c) in [GROUPS.slice(0, 1), GROUPS.slice(1)]"
          :key="c"
          class="flex flex-col gap-6"
        >
          <fieldset
            v-for="g in chunk"
            :key="g.title"
            class="flex flex-col gap-4"
          >
            <legend class="mb-1 text-base font-semibold text-teks">
              {{ g.title }}
            </legend>
            <BaseField
              v-for="f in g.fields"
              :key="f.key"
              v-slot="field"
              :label="f.label"
              :hint="f.hint ?? ''"
              :error="form.errors[f.key] ?? ''"
            >
              <TextArea
                v-if="f.multiline"
                :id="field.id"
                v-model="form.values[f.key]"
                :rows="3"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
              <TextInput
                v-else
                :id="field.id"
                v-model="form.values[f.key]"
                :type="f.type ?? 'text'"
                :inputmode="f.inputmode"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </fieldset>
        </div>
      </div>
    </form>
    <template #footer>
      <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <BaseButton
          variant="text"
          @click="open = false"
        >
          Batal
        </BaseButton>
        <BaseButton
          type="submit"
          form="form-data-diri"
          :loading="form.saving"
          loading-text="Menyimpan…"
        >
          Simpan data diri
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
