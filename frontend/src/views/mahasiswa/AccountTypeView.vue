<script setup>
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { becomeStudent } from '../../api/students';
import BaseButton from '../../components/BaseButton.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import { buttonClasses } from '../../components/button-classes';
import { useAuthStore } from '../../stores/auth';

// Akun Google baru selalu dibuat sebagai akun instansi. Sebelum mengisi identitas instansi, pemiliknya memilih jalurnya
// (2026-11-11): instansi mendaftarkan siswa atau mahasiswanya, sedangkan mahasiswa aktif boleh melamar sendiri.
// Siswa SMK/SMA tetap didaftarkan sekolahnya, jadi tidak ada pilihan siswa.
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const redirect = computed(() => (typeof route.query.redirect === 'string' ? { redirect: route.query.redirect } : {}));
const saving = ref(false);
const error = ref('');

async function chooseStudent() {
  saving.value = true;
  error.value = '';
  try {
    await becomeStudent();
    // Peran tersimpan di token sesi, jadi sesi diperbarui supaya peran mahasiswa langsung berlaku.
    await auth.refreshSession();
    router.replace({ name: 'profil-mahasiswa', query: redirect.value });
  } catch (err) {
    error.value = err.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-3xl flex-col gap-4 lg:gap-6">
    <p class="max-w-prose text-base text-teks-lembut">
      Pilih sekali di awal. Pilihan ini menentukan formulir yang Anda isi dan tidak bisa diganti sendiri setelah dipakai.
    </p>
    <InlineAlert
      v-if="error"
      tone="bahaya"
    >
      {{ error }}
    </InlineAlert>
    <div class="grid gap-4 md:grid-cols-2">
      <section
        class="flex flex-col gap-3 rounded-lg border border-garis bg-permukaan p-5 md:p-6"
        aria-labelledby="jenis-instansi"
      >
        <h2
          id="jenis-instansi"
          class="text-lg font-semibold"
        >
          Sekolah atau kampus
        </h2>
        <p class="text-base text-teks-lembut">
          Untuk guru, BKK, atau bagian kerja sama yang mendaftarkan siswa atau mahasiswanya sekaligus. Siswa SMK/SMA sederajat didaftarkan lewat jalur ini.
        </p>
        <RouterLink
          :to="{ name: 'identitas-instansi', query: redirect }"
          :class="['mt-auto', buttonClasses('secondary')]"
        >
          Isi identitas instansi
        </RouterLink>
      </section>
      <section
        class="flex flex-col gap-3 rounded-lg border border-garis bg-permukaan p-5 md:p-6"
        aria-labelledby="jenis-mahasiswa"
      >
        <h2
          id="jenis-mahasiswa"
          class="text-lg font-semibold"
        >
          Mahasiswa
        </h2>
        <p class="text-base text-teks-lembut">
          Untuk mahasiswa aktif yang melamar magang sendiri. Siapkan CV, KTM, dan surat pengantar dari kampus. MOU tetap diurus kampus Anda bersama HRD.
        </p>
        <BaseButton
          class="mt-auto"
          :loading="saving"
          loading-text="Menyimpan…"
          @click="chooseStudent"
        >
          Lanjut sebagai mahasiswa
        </BaseButton>
      </section>
    </div>
  </div>
</template>
