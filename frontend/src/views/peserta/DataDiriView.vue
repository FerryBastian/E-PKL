<script setup>
import ParticipantsView from './ParticipantsView.vue';

// Komponen tersendiri untuk rute Data Diri PKL: RouterView tidak memakai key, jadi rute yang memakai komponen yang sama
// dengan PKL Berjalan akan memakai ulang instansinya (daftar dan saringan menempel ke rute pertama yang dibuka).
</script>

<template>
  <ParticipantsView mode="data-diri" />
</template>
