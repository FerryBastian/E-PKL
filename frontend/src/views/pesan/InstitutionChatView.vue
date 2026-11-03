<script setup>
import MessageThreadView from './MessageThreadView.vue';

// Chat HRD untuk akun instansi: satu percakapan berkelanjutan dengan HRD, langsung terbuka tanpa daftar atau formulir.
</script>

<template>
  <!-- Tinggi layar dikurangi bilah atas (56px) dan jarak atas-bawah main (48px): hanya isi chat yang menggulir. -->
  <div class="mx-auto h-[calc(100dvh-6.5rem)] min-h-[28rem] max-w-5xl overflow-hidden rounded-lg border border-garis bg-dasar">
    <MessageThreadView />
  </div>
</template>
