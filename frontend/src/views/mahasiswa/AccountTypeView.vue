<script setup>
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { becomeStudent } from '../../api/students';
import BaseButton from '../../components/BaseButton.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import { buttonClasses } from '../../components/button-classes';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Akun Google baru selalu dibuat sebagai akun instansi. Sebelum mengisi identitas instansi, pemiliknya memilih jalurnya
// (2026-11-11): instansi mendaftarkan siswa atau mahasiswanya, sedangkan mahasiswa aktif boleh melamar sendiri. Sejak
// 2026-11-17 siswa SMK/SMA yang dibebaskan sekolahnya mencari tempat PKL sendiri juga boleh mendaftar sendiri.
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const toast = useToastStore();
const redirect = computed(() => (typeof route.query.redirect === 'string' ? { redirect: route.query.redirect } : {}));
const saving = ref('');
const error = ref('');

async function chooseStudent(jenis) {
  saving.value = jenis;
  error.value = '';
  try {
    await becomeStudent(jenis);
    // Peran tersimpan di token sesi, jadi sesi diperbarui supaya peran mahasiswa langsung berlaku. Kategori dibawa ke
    // form profil, yang menyimpannya bersama isian lainnya.
    await auth.refreshSession();
    toast.success('Jenis akun disimpan. Lengkapi profil Anda.');
    router.replace({ name: 'profil-mahasiswa', query: { ...redirect.value, jenis } });
  } catch (err) {
    error.value = err.message;
  } finally {
    saving.value = '';
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-4 lg:gap-6">
    <p class="max-w-prose text-base text-teks-lembut">
      Pilih sekali di awal. Pilihan ini menentukan formulir yang Anda isi dan tidak bisa diganti sendiri setelah dipakai.
    </p>
    <InlineAlert
      v-if="error"
      tone="bahaya"
    >
      {{ error }}
    </InlineAlert>
    <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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
          Untuk guru, BKK, atau bagian kerja sama yang mendaftarkan siswa atau mahasiswanya sekaligus.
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
        aria-labelledby="jenis-siswa"
      >
        <h2
          id="jenis-siswa"
          class="text-lg font-semibold"
        >
          Siswa SMK/SMA
        </h2>
        <p class="text-base text-teks-lembut">
          Untuk siswa yang mencari tempat PKL sendiri atas izin sekolah. Siapkan NISN, nama guru pembimbing, dan nomor telepon sekolah. Sekolah dikabari saat Anda diterima.
        </p>
        <BaseButton
          class="mt-auto"
          :loading="saving === 'siswa'"
          :disabled="Boolean(saving) && saving !== 'siswa'"
          loading-text="Menyimpan…"
          @click="chooseStudent('siswa')"
        >
          Lanjut sebagai siswa
        </BaseButton>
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
          Untuk mahasiswa aktif yang melamar magang sendiri. Siapkan CV, KTM, surat pengantar, dan nomor telepon kampus. MOU tetap diurus kampus Anda bersama HRD.
        </p>
        <BaseButton
          class="mt-auto"
          :loading="saving === 'mahasiswa'"
          :disabled="Boolean(saving) && saving !== 'mahasiswa'"
          loading-text="Menyimpan…"
          @click="chooseStudent('mahasiswa')"
        >
          Lanjut sebagai mahasiswa
        </BaseButton>
      </section>
    </div>
  </div>
</template>
