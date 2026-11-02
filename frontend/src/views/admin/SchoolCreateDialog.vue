<script setup>
import { ref, useId, watch } from 'vue';
import { createSchool } from '../../api/schools';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import SchoolForm from '../../components/SchoolForm.vue';
import { useToastStore } from '../../stores/toast';

const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['saved']);

const toast = useToastStore();
const formId = useId();
const dialog = ref(null);
const schoolForm = ref(null);
// Kunci baru setiap kali dibuka supaya formulir selalu mulai kosong.
const formKey = ref(0);
watch(open, (value) => { if (value) formKey.value += 1; });

async function submit(form) {
  const school = await createSchool(form);
  toast.success(`${school.name} ditambahkan. Buka sekolahnya untuk mengunggah MOU.`);
  emit('saved', school.id);
  open.value = false;
}
</script>

<template>
  <BaseDialog
    ref="dialog"
    v-model:open="open"
    size="lg"
    :dirty="Boolean(schoolForm?.dirty)"
    title="Tambah sekolah"
  >
    <SchoolForm
      :key="formKey"
      ref="schoolForm"
      :form-id="formId"
      :show-actions="false"
      :submit="submit"
    />
    <template #footer>
      <div class="flex justify-end gap-3">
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
          :loading="Boolean(schoolForm?.saving)"
          loading-text="Menyimpan…"
          class="max-md:w-full"
        >
          Simpan sekolah
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
