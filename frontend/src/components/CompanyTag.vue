<script setup>
// Penanda perusahaan pemilik lowongan di portal publik (docs/multi-perusahaan.md). Lowongan DTECH dan BMI tampil bersama dan
// pendaftarannya masuk ke HRD perusahaan itu, jadi nama perusahaannya selalu tertulis. Hanya penanda ini yang memakai warna
// perusahaan (data-perusahaan di elemennya sendiri, warna.md bagian 7); halamannya tetap bertema bawaan, karena tema
// perusahaan hanya berlaku di aplikasi setelah masuk.
defineProps({
  company: { type: Object, default: null },
  onNav: { type: Boolean, default: false },
});
</script>

<template>
  <span
    v-if="company"
    :data-perusahaan="company.kode"
    class="inline-flex shrink-0 items-center rounded-sm px-1.5 py-0.5 text-xs font-semibold"
    :class="onNav ? 'bg-nav-panel text-nav-teks' : 'bg-primer-lembut text-tautan'"
  >{{ company.namaSingkat }}</span>
</template>
