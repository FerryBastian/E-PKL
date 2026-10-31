<script setup>
import { onMounted, ref } from 'vue';
import { api } from '../services/api';

// Placeholder until the first real page exists: confirms the frontend reaches the API and the API reaches PostgreSQL.
const status = ref('Memeriksa koneksi…');
onMounted(async () => {
  try {
    await api('/health');
    status.value = 'API dan database terhubung.';
  } catch (error) {
    status.value = error.message;
  }
});
</script>
<template>
  <main class="p-4">
    <h1 class="text-2xl font-semibold">
      E-PKL
    </h1>
    <p>{{ status }}</p>
  </main>
</template>
