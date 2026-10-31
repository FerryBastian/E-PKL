<script setup>
import StateMessage from '../components/StateMessage.vue';
import { buttonClasses } from '../components/button-classes';
</script>

<template>
  <section class="rounded-lg border border-garis bg-permukaan">
    <StateMessage
      kind="empty"
      message="Halaman tidak ditemukan. Alamatnya mungkin salah ketik atau halaman sudah dipindahkan."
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
