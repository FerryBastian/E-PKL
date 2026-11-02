<script setup>
import { watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseDialog from './BaseDialog.vue';

// Detail data dibuka sebagai modal lebar di atas daftarnya (keputusan pengguna 2026-11-02, DESIGN.md bagian 5). Detail
// adalah rute anak dengan alamat lamanya (mis. /kebutuhan/12), jadi tautan email, muat ulang, dan tombol back tetap
// berfungsi. Menutup modal kembali ke halaman sebelum modal dibuka (daftar beserta filternya, beranda, audit log, …);
// bila detail dibuka langsung dari tautan, kembali ke daftar. `closed` dipancarkan supaya daftar memuat ulang datanya.
const props = defineProps({ list: { type: String, required: true } });
const emit = defineEmits(['closed']);
const route = useRoute();
const router = useRouter();

let entry = null;
watch(() => route.name !== props.list && route.matched.some((r) => r.name === props.list), (inDetail) => {
  if (inDetail && !entry) entry = { position: window.history.state?.position, hadBack: Boolean(window.history.state?.back) };
  if (!inDetail && entry) {
    entry = null;
    emit('closed');
  }
}, { immediate: true });

function close() {
  const position = window.history.state?.position;
  if (entry?.hadBack && typeof entry.position === 'number' && typeof position === 'number') router.go(entry.position - position - 1);
  else router.push({ name: props.list });
}
</script>

<template>
  <RouterView v-slot="{ Component, route: detail }">
    <BaseDialog
      v-if="Component"
      :open="true"
      size="xl"
      :title="detail.meta.modalTitle ?? 'Detail'"
      @update:open="(value) => { if (!value) close(); }"
    >
      <component
        :is="Component"
        :key="detail.params.id"
      />
    </BaseDialog>
  </RouterView>
</template>
