<script setup>
// Pembuka halaman daftar (DESIGN.md bagian 5). Judul halaman berdiri sendiri di AppLayout, jadi:
// - aksi halaman (slot) dipindah ke ujung kanan toolbar daftar (#aksi-daftar di ListToolbar), dekat data yang dikenainya,
//   seperti toolbar tabel IBM Carbon;
// - halaman tanpa toolbar daftar menampilkan aksinya di baris sendiri di bawah judul, rata kanan;
// - satu kalimat keterangan pendek tetap tampil di tempat bila memang perlu.
import { onMounted, ref } from 'vue';

defineProps({ description: { type: String, default: '' } });
// Tujuan ditentukan setelah halaman terpasang: seluruh pohon halaman (termasuk ListToolbar) sudah ada di DOM saat itu.
const target = ref(null);
const mounted = ref(false);
onMounted(() => {
  target.value = document.getElementById('aksi-daftar') ? '#aksi-daftar' : null;
  mounted.value = true;
});
</script>

<template>
  <p
    v-if="description"
    class="-mt-2 max-w-3xl text-sm text-teks-lembut"
  >
    {{ description }}
  </p>
  <Teleport
    v-if="$slots.default && target"
    :to="target"
  >
    <slot />
  </Teleport>
  <div
    v-else-if="$slots.default && mounted"
    class="flex flex-wrap justify-end gap-2 max-sm:[&>*]:flex-1"
  >
    <slot />
  </div>
</template>
