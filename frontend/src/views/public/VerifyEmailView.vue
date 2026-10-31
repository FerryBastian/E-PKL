<script setup>
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { verifyEmail } from '../../api/auth';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';

const route = useRoute();
const state = ref({ status: 'loading', message: '' });

onMounted(async () => {
  const token = typeof route.query.token === 'string' ? route.query.token : '';
  if (!token) {
    state.value = { status: 'error', message: 'Tautan verifikasi tidak lengkap. Buka lagi tautan dari email Anda.' };
    return;
  }
  try {
    const { message } = await verifyEmail(token);
    state.value = { status: 'done', message };
  } catch (error) {
    state.value = { status: 'error', message: error.message };
  }
});
</script>

<template>
  <div class="max-w-xl">
    <StateMessage
      v-if="state.status === 'loading'"
      kind="loading"
      message="Memverifikasi email…"
    />
    <InlineAlert
      v-else
      :tone="state.status === 'done' ? 'sukses' : 'bahaya'"
      :title="state.status === 'done' ? 'Email terverifikasi' : 'Verifikasi gagal'"
    >
      {{ state.message }}
    </InlineAlert>
    <RouterLink
      v-if="state.status !== 'loading'"
      :to="{ name: state.status === 'done' ? 'masuk' : 'daftar-sekolah' }"
      class="mt-6 inline-flex h-11 items-center text-sm text-primer underline-offset-2 hover:underline"
    >
      {{ state.status === 'done' ? 'Ke halaman masuk' : 'Daftar ulang akun sekolah' }}
    </RouterLink>
  </div>
</template>
