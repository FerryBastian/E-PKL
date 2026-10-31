<script setup>
import { useRouter } from 'vue-router';
import { createSchool } from '../../api/schools';
import SchoolForm from '../../components/SchoolForm.vue';
import { useToastStore } from '../../stores/toast';

const router = useRouter();
const toast = useToastStore();

async function submit(form) {
  const school = await createSchool(form);
  toast.success(`${school.name} ditambahkan. Lanjutkan dengan mengunggah MOU.`);
  router.replace({ name: 'sekolah-detail', params: { id: school.id } });
}
</script>

<template>
  <div class="max-w-3xl rounded-lg border border-garis bg-permukaan p-4 md:p-6">
    <SchoolForm
      :submit="submit"
      submit-label="Simpan sekolah"
    />
  </div>
</template>
