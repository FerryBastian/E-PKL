<script setup>
// Penanda perusahaan pemilik lowongan di portal publik (docs/multi-perusahaan.md). Lowongan DTECH dan BMI tampil bersama dan
// pendaftarannya masuk ke HRD perusahaan itu, jadi nama perusahaannya selalu tertulis. Sejak 2026-11-15 penanda ini netral
// untuk semua perusahaan (keputusan pengguna: merah BMI bertabrakan dengan arah biru-hitam portal); perusahaan dibedakan
// lewat namanya. Tema warna perusahaan hanya berlaku di aplikasi setelah masuk. `lengkap` (2026-11-19, permintaan klien):
// halaman publik menyebut nama lengkap perusahaan; nama singkat tetap dipakai di dalam aplikasi (lonceng, ganti peran).
defineProps({
  company: { type: Object, default: null },
  onNav: { type: Boolean, default: false },
  lengkap: { type: Boolean, default: false },
});
</script>

<template>
  <span
    v-if="company"
    class="inline-flex max-w-full shrink-0 items-center rounded-sm px-1.5 py-0.5 text-xs font-semibold"
    :class="onNav ? 'bg-nav-panel text-nav-teks' : 'bg-permukaan-2 text-teks-lembut'"
  >{{ lengkap ? company.nama ?? company.namaSingkat : company.namaSingkat }}</span>
</template>
