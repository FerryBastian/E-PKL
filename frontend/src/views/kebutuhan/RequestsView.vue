<script setup>
import { useAuthStore } from '../../stores/auth';
import RequestDivisionList from './RequestDivisionList.vue';
import RequestStageList from './RequestStageList.vue';

// HRD dan admin memakai tab menurut tahap (2026-12-29); akun Divisi hanya punya satu divisi, jadi tetap daftar biasa.
const isDivisi = useAuthStore().hasRole('divisi');
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <RequestDivisionList v-if="isDivisi" />
    <RequestStageList v-else />
  </div>
</template>
