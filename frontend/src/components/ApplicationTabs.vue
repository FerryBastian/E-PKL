<script setup>
// Pengajuan PKL instansi punya dua tab berupa tautan, supaya tiap tab tetap punya alamat dan filternya sendiri.
defineProps({ current: { type: String, required: true } });

const tabs = [
  { name: 'pengajuan-saya', label: 'Pengajuan' },
  { name: 'lowongan-siswa', label: 'Lowongan dibuka' },
];
</script>

<template>
  <nav
    aria-label="Bagian Pengajuan PKL"
    class="flex gap-1 overflow-x-auto border-b border-garis"
  >
    <RouterLink
      v-for="tab in tabs"
      :key="tab.name"
      :to="{ name: tab.name }"
      :aria-current="tab.name === current ? 'page' : undefined"
      class="-mb-px inline-flex h-11 shrink-0 items-center border-b-2 px-4 text-sm font-medium"
      :class="tab.name === current ? 'border-tautan text-tautan' : 'border-transparent text-teks-lembut hover:text-teks'"
    >
      {{ tab.label }}
    </RouterLink>
  </nav>
</template>
