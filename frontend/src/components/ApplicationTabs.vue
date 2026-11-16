<script setup>
import { segmentedGroup, segmentedItem } from './button-classes';
// Pengajuan PKL instansi punya dua tab berupa tautan, supaya tiap tab tetap punya alamat dan filternya sendiri.
defineProps({ current: { type: String, required: true } });

const tabs = [
  { name: 'pengajuan-saya', label: 'Pengajuan' },
  { name: 'lowongan-siswa', label: 'Program PKL dibuka' },
];
</script>

<template>
  <nav
    aria-label="Bagian Pengajuan PKL"
    :class="[segmentedGroup, 'w-fit']"
  >
    <RouterLink
      v-for="tab in tabs"
      :key="tab.name"
      :to="{ name: tab.name }"
      :aria-current="tab.name === current ? 'page' : undefined"
      :class="segmentedItem(tab.name === current)"
    >
      {{ tab.label }}
    </RouterLink>
  </nav>
</template>
