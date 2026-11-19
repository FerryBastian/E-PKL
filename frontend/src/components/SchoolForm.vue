<script setup>
import { useErrorReset } from '../lib/use-error-reset';
import { computed, reactive, ref, watch } from 'vue';
import { schoolTypeLabels } from '../lib/status';
import BaseButton from './BaseButton.vue';
import BaseField from './BaseField.vue';
import InlineAlert from './InlineAlert.vue';
import SelectInput from './SelectInput.vue';
import TextArea from './TextArea.vue';
import TextInput from './TextInput.vue';

// Formulir identitas sekolah untuk tambah dan ubah. `submit` menerima isian dan mengembalikan Promise.
// Di dialog, tombol simpan dipindah ke footer: `showActions` dimatikan dan tombol footer memakai `formId`.
const props = defineProps({
  school: { type: Object, default: null },
  submit: { type: Function, required: true },
  submitLabel: { type: String, default: '' },
  variant: { type: String, default: 'primary' },
  formId: { type: String, default: undefined },
  showActions: { type: Boolean, default: true },
});

const typeOptions = Object.entries(schoolTypeLabels).map(([value, label]) => ({ value, label }));
const blank = () => ({ name: '', type: 'smk', address: '', contactName: '', contactEmail: '', contactPhone: '' });
const form = reactive(blank());
const snapshot = ref('');
watch(() => props.school, (school) => {
  Object.assign(form, blank(), school
    ? Object.fromEntries(Object.keys(blank()).map((key) => [key, school[key] ?? '']))
    : {});
  snapshot.value = JSON.stringify(form);
}, { immediate: true });
const dirty = computed(() => JSON.stringify(form) !== snapshot.value);

const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const saving = ref(false);

async function save() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    await props.submit({ ...form });
    snapshot.value = JSON.stringify(form);
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
defineExpose({ saving, dirty });
</script>

<template>
  <form
    :id="formId"
    class="@container flex flex-col gap-4"
    novalidate
    @submit.prevent="save"
  >
    <InlineAlert
      v-if="formError"
      tone="bahaya"
    >
      {{ formError }}
    </InlineAlert>
    <!-- Wadah ≥768px (dialog Tambah sekolah): isian pendek berdampingan supaya formulir tidak perlu digulir. -->
    <div class="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_15rem]">
      <BaseField
        v-slot="field"
        label="Nama sekolah atau kampus"
        :error="errors.name"
      >
        <TextInput
          :id="field.id"
          v-model="form.name"
          autocomplete="off"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <BaseField
        v-slot="field"
        label="Jenis"
        :error="errors.type"
      >
        <SelectInput
          :id="field.id"
          v-model="form.type"
          :options="typeOptions"
          class="md:w-60 @3xl:w-full"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
    </div>
    <BaseField
      v-slot="field"
      label="Alamat"
      optional
      :error="errors.address"
    >
      <TextArea
        :id="field.id"
        v-model="form.address"
        :rows="3"
        :invalid="field.invalid"
        :described-by="field.describedBy"
      />
    </BaseField>
    <div class="grid gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">
      <BaseField
        v-slot="field"
        label="Nama kontak"
        optional
        :error="errors.contactName"
      >
        <TextInput
          :id="field.id"
          v-model="form.contactName"
          autocomplete="off"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <BaseField
        v-slot="field"
        label="Telepon kontak"
        optional
        :error="errors.contactPhone"
      >
        <TextInput
          :id="field.id"
          v-model="form.contactPhone"
          type="tel"
          inputmode="tel"
          autocomplete="off"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <BaseField
        v-slot="field"
        class="@lg:col-span-2 @3xl:col-span-1"
        label="Email kontak"
        optional
        :error="errors.contactEmail"
      >
        <TextInput
          :id="field.id"
          v-model="form.contactEmail"
          type="email"
          inputmode="email"
          autocomplete="off"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
    </div>
    <div
      v-if="showActions"
      class="mt-2 flex md:justify-end"
    >
      <BaseButton
        type="submit"
        :variant="variant"
        :loading="saving"
        loading-text="Menyimpan…"
        class="max-md:w-full"
      >
        {{ submitLabel }}
      </BaseButton>
    </div>
  </form>
</template>
