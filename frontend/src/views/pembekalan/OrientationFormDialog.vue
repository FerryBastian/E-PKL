<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, reactive, ref, watch } from 'vue';
import { createOrientation, updateOrientation } from '../../api/orientations';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';

// Formulir sesi pembekalan untuk membuat sesi baru atau mengubah sesi yang ada (`session` diisi).
const open = defineModel('open', { type: Boolean, default: false });
const props = defineProps({ session: { type: Object, default: null } });
const emit = defineEmits(['saved']);

// Kontak HRD dipisah menjadi nama dan nomor (2026-11-13).
const blank = () => ({ tanggal: '', waktu: '08:00', lokasi: '', kontakNama: '', kontakNomor: '', catatan: '' });
const fromSession = (s) => ({ tanggal: s.tanggal, waktu: s.waktu, lokasi: s.lokasi, kontakNama: s.kontakNama, kontakNomor: s.kontakNomor, catatan: s.catatan ?? '' });
const form = reactive(blank());
const initial = ref(blank());
const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const saving = ref(false);
const editing = computed(() => Boolean(props.session));
const invited = computed(() => props.session?.attendees?.length ?? 0);
const dirty = computed(() => Object.keys(form).some((key) => form[key] !== initial.value[key]));

watch(open, (value) => {
  if (!value) return;
  initial.value = props.session ? fromSession(props.session) : blank();
  Object.assign(form, initial.value);
  errors.value = {};
  formError.value = '';
});

// Saat mengubah, hanya isian yang berubah yang dikirim, supaya peserta tidak diberi tahu perubahan yang tidak ada.
const changes = () => Object.fromEntries(Object.keys(form).filter((key) => form[key] !== initial.value[key]).map((key) => [key, form[key]]));

async function save() {
  errors.value = {};
  formError.value = '';
  if (editing.value && !dirty.value) {
    open.value = false;
    return;
  }
  saving.value = true;
  try {
    const session = editing.value
      ? await updateOrientation(props.session.id, changes())
      : await createOrientation({ ...form, catatan: form.catatan || undefined });
    initial.value = { ...form };
    open.value = false;
    emit('saved', session);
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
    v-model:open="open"
    :title="editing ? 'Ubah sesi pembekalan' : 'Buat sesi pembekalan'"
    :dirty="dirty && !saving"
  >
    <form
      class="flex flex-col gap-4"
      novalidate
      @submit.prevent="save"
    >
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>
      <p
        v-if="editing && invited"
        class="text-base text-teks-lembut"
      >
        Bila tanggal, jam, atau lokasi diubah, {{ invited }} peserta yang sudah diundang menerima pemberitahuan jadwal baru.
      </p>
      <div class="grid gap-4 md:grid-cols-2">
        <BaseField
          v-slot="field"
          label="Tanggal"
          :error="errors.tanggal"
        >
          <TextInput
            :id="field.id"
            v-model="form.tanggal"
            type="date"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Jam mulai (WIB)"
          :error="errors.waktu"
        >
          <TextInput
            :id="field.id"
            v-model="form.waktu"
            type="time"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </div>
      <BaseField
        v-slot="field"
        label="Lokasi"
        :error="errors.lokasi"
      >
        <TextInput
          :id="field.id"
          v-model="form.lokasi"
          autocomplete="off"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <!-- Kontak yang bisa dihubungi peserta; keduanya dikirim di undangan pembekalan. -->
      <div class="grid gap-4 md:grid-cols-2">
        <BaseField
          v-slot="field"
          label="Nama kontak HRD"
          :error="errors.kontakNama"
        >
          <TextInput
            :id="field.id"
            v-model="form.kontakNama"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Nomor HP kontak"
          hint="Mis. 0812-3456-7890."
          :error="errors.kontakNomor"
        >
          <TextInput
            :id="field.id"
            v-model="form.kontakNomor"
            type="tel"
            inputmode="tel"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </div>
      <BaseField
        v-slot="field"
        label="Catatan untuk peserta"
        optional
        :error="errors.catatan"
      >
        <TextArea
          :id="field.id"
          v-model="form.catatan"
          :rows="3"
          :described-by="field.describedBy"
        />
      </BaseField>
      <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <BaseButton
          variant="text"
          @click="open = false"
        >
          Batal
        </BaseButton>
        <BaseButton
          type="submit"
          :loading="saving"
          loading-text="Menyimpan…"
        >
          {{ editing ? 'Simpan perubahan' : 'Buat sesi' }}
        </BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>
