<script setup>
// Foto latar dekoratif section beranda publik (foto dari pemilik di public/foto). Dibuat transparan, lalu ditutup
// gradasi warna latar section dari sudut kiri atas, tempat judul dan teks berada, supaya tulisan tetap terbaca.
// Bila berkas foto belum ada, browser tidak menampilkan apa pun dan section terlihat seperti biasa.
defineProps({
  src: { type: String, required: true },
  tone: { type: String, default: 'dasar', validator: (v) => ['dasar', 'permukaan', 'nav'].includes(v) },
});

const photo = {
  dasar: 'opacity-[0.16]',
  permukaan: 'opacity-[0.15]',
  nav: 'opacity-40 grayscale mix-blend-luminosity',
};
const veil = {
  dasar: 'bg-gradient-to-br from-dasar via-dasar/85 to-dasar/10',
  permukaan: 'bg-gradient-to-br from-permukaan via-permukaan/85 to-permukaan/10',
  nav: 'bg-gradient-to-r from-nav via-nav/80 to-nav/70 lg:to-nav/20',
};
</script>

<template>
  <div
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
  >
    <div
      class="absolute inset-0 bg-cover bg-center"
      :class="photo[tone]"
      :style="{ backgroundImage: `url(${src})` }"
    />
    <div
      class="absolute inset-0"
      :class="veil[tone]"
    />
  </div>
</template>
