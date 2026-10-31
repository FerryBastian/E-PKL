<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import StateMessage from '../components/StateMessage.vue';
import { buttonClasses } from '../components/button-classes';
import { roleLabels } from '../lib/status';

const route = useRoute();
const message = computed(() => {
  const roles = String(route.query.peran || '').split(',').map((role) => roleLabels[role]).filter(Boolean);
  return roles.length ? `Halaman ini hanya untuk ${roles.join(' dan ')}.` : 'Anda tidak memiliki akses ke halaman ini.';
});
</script>

<template>
  <section class="rounded-lg border border-garis bg-permukaan">
    <StateMessage
      kind="forbidden"
      :message="message"
    >
      <RouterLink
        :to="{ name: 'beranda' }"
        :class="buttonClasses('secondary')"
      >
        Kembali ke beranda
      </RouterLink>
    </StateMessage>
  </section>
</template>
