<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { authOptions, googleLoginUrl } from '../../api/auth';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import PasswordInput from '../../components/PasswordInput.vue';
import TextInput from '../../components/TextInput.vue';
import { buttonClasses } from '../../components/button-classes';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const form = reactive({ email: '', password: '' });
const fieldErrors = ref({});
const formError = ref('');
const submitting = ref(false);

const notice = computed(() => {
  if (route.query.alasan === 'sesi') return { tone: 'info', text: 'Sesi Anda sudah berakhir. Silakan masuk kembali.' };
  if (route.query.alasan === 'sandi-baru') return { tone: 'sukses', text: 'Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru.' };
  return googleNotices[route.query.alasan] ?? null;
});

// Alasan dari backend setelah kembali dari Google (lihat googleCallback).
const googleNotices = {
  'google-staf': { tone: 'info', text: 'Akun Admin, HRD, dan Divisi masuk dengan email dan kata sandi, bukan Google.' },
  'google-menunggu': { tone: 'info', text: 'Akun ini belum bisa dipakai. Hubungi HRD.' },
  'google-nonaktif': { tone: 'bahaya', text: 'Akun dengan email ini nonaktif. Siswa SMK/SMA tidak perlu masuk: status dan form data diri dikirim lewat email. Perwakilan instansi dan mahasiswa silakan hubungi HRD.' },
  'google-batal': { tone: 'info', text: 'Masuk dengan Google dibatalkan.' },
  'google-gagal': { tone: 'bahaya', text: 'Masuk dengan Google gagal. Coba lagi, atau masuk dengan email dan kata sandi.' },
  'google-belum-aktif': { tone: 'info', text: 'Masuk dengan Google belum tersedia. Masuk dengan email dan kata sandi.' },
  'google-terlalu-sering': { tone: 'warn', text: 'Terlalu banyak percobaan masuk dengan Google dari jaringan ini. Tunggu 15 menit lalu coba lagi.' },
};

// Susunan mengikuti contoh pilihan pengguna: email dan kata sandi di atas, lalu pemisah dan tombol Google. Tombol
// Google hanya tampil bila backend sudah diberi client ID dan secret.
const googleEnabled = ref(false);
// Karyawan DTECH dan BMI masuk dengan username DBIS di isian yang sama (2026-11-13); isian tanpa "@" dikirim ke DBIS.
const dbisEnabled = ref(false);
onMounted(async () => {
  try {
    const options = await authOptions();
    googleEnabled.value = options.google;
    dbisEnabled.value = Boolean(options.dbis);
  } catch {
    googleEnabled.value = false;
  }
});

// Hanya path internal yang diterima, supaya parameter redirect tidak bisa mengarah ke situs lain.
const redirectTarget = () => {
  const target = route.query.redirect;
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : '/';
};

async function submit() {
  fieldErrors.value = {};
  formError.value = '';
  submitting.value = true;
  try {
    await auth.login(form.email, form.password);
    toast.success('Berhasil masuk.');
    router.replace(redirectTarget());
  } catch (error) {
    if (error.details) fieldErrors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <p class="-mt-3 text-base text-teks-lembut">
      Masuk untuk mendaftarkan dan memantau PKL.
    </p>

    <InlineAlert
      v-if="notice"
      :tone="notice.tone"
    >
      {{ notice.text }}
    </InlineAlert>

    <div class="flex flex-col gap-6 rounded-lg border border-garis bg-permukaan p-5 md:p-8">
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="submit"
      >
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          :label="dbisEnabled ? 'Email atau username karyawan' : 'Email'"
          :hint="dbisEnabled ? 'Karyawan memakai username dan kata sandi DBIS.' : ''"
          :error="fieldErrors.email"
        >
          <TextInput
            :id="field.id"
            v-model="form.email"
            :type="dbisEnabled ? 'text' : 'email'"
            autocomplete="username"
            :inputmode="dbisEnabled ? 'text' : 'email'"
            autocapitalize="none"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Kata sandi"
          :error="fieldErrors.password"
        >
          <PasswordInput
            :id="field.id"
            v-model="form.password"
            autocomplete="current-password"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <RouterLink
          :to="{ name: 'lupa-kata-sandi' }"
          class="-mt-1 inline-flex min-h-11 items-center self-end text-sm text-tautan underline-offset-2 hover:underline"
        >
          Lupa kata sandi?
        </RouterLink>
        <BaseButton
          type="submit"
          :loading="submitting"
          loading-text="Memeriksa…"
          block
        >
          Masuk
        </BaseButton>
      </form>

      <template v-if="googleEnabled">
        <p
          class="flex items-center gap-3 text-sm text-teks-lembut"
          aria-hidden="true"
        >
          <span class="h-px flex-1 bg-garis" />
          atau
          <span class="h-px flex-1 bg-garis" />
        </p>
        <a
          :href="googleLoginUrl(redirectTarget() === '/' ? '' : redirectTarget())"
          :class="[buttonClasses('secondary', { block: true }), 'gap-3']"
        >
          <svg
            viewBox="0 0 48 48"
            class="size-5 shrink-0"
            aria-hidden="true"
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          Masuk dengan Google
        </a>
        <p class="text-sm text-teks-lembut">
          Untuk perwakilan sekolah atau kampus, dan mahasiswa yang melamar magang sendiri.
        </p>
      </template>
    </div>
  </div>
</template>
