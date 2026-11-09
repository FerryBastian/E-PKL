<script setup>
import MessageThreadView from './MessageThreadView.vue';

// Chat HRD untuk akun instansi: satu percakapan berkelanjutan dengan HRD, langsung terbuka tanpa daftar atau formulir.
</script>

<template>
  <!-- Tinggi layar dikurangi bilah atas (56px) dan jarak atas-bawah main (48px): hanya isi chat yang menggulir. -->
  <!-- Di HP chat selebar layar seperti aplikasi chat, dan menyusut mengikuti keyboard (dvh) serta bilah bawah. -->
  <div class="mx-auto h-[calc(100dvh-6.5rem)] min-h-[28rem] max-w-5xl overflow-hidden rounded-lg border border-garis bg-dasar max-md:-mx-4 max-md:-my-6 max-md:h-[calc(100dvh-3.5rem-var(--bilah-bawah))] max-md:min-h-0 max-md:rounded-none max-md:border-0">
    <MessageThreadView />
  </div>
</template>
