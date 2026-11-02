<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { authOptions, googleLoginUrl } from '../../api/auth';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import TextInput from '../../components/TextInput.vue';
import { buttonClasses } from '../../components/button-classes';
import { useAuthStore } from '../../stores/auth';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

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
  'google-menunggu': { tone: 'info', text: 'Email akun sekolah Anda sudah terverifikasi. Akun menunggu persetujuan HRD; kami mengirim email setelah disetujui.' },
  'google-nonaktif': { tone: 'bahaya', text: 'Akun dengan email Google ini nonaktif. Hubungi HRD.' },
  'google-batal': { tone: 'info', text: 'Masuk dengan Google dibatalkan.' },
  'google-gagal': { tone: 'bahaya', text: 'Masuk dengan Google gagal. Coba lagi, atau masuk dengan email dan kata sandi.' },
  'google-belum-aktif': { tone: 'info', text: 'Masuk dengan Google belum tersedia. Masuk dengan email dan kata sandi.' },
};

// Tombol Google hanya tampil bila backend sudah diberi client ID dan secret.
const googleEnabled = ref(false);
onMounted(async () => {
  try {
    googleEnabled.value = (await authOptions()).google;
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
  <div class="max-w-md">
    <p class="mb-6 max-w-prose text-base text-teks-lembut">
      Untuk HRD, Divisi, Admin, sekolah mitra, dan siswa pendaftar PKL. Akun siswa dibuat otomatis saat mendaftar; buat kata sandinya lewat tautan di email pendaftaran.
    </p>

    <InlineAlert
      v-if="notice"
      :tone="notice.tone"
      class="mb-6"
    >
      {{ notice.text }}
    </InlineAlert>

    <form
      class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      novalidate
      @submit.prevent="submit"
    >
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>

      <template v-if="googleEnabled">
        <div class="flex flex-col gap-2">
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
            Untuk siswa dan sekolah mitra. Email Google yang belum terdaftar dibuatkan akun siswa.
          </p>
        </div>
        <p class="flex items-center gap-3 text-sm text-teks-lembut">
          <span
            class="h-px flex-1 bg-garis"
            aria-hidden="true"
          />
          atau dengan email dan kata sandi
          <span
            class="h-px flex-1 bg-garis"
            aria-hidden="true"
          />
        </p>
      </template>

      <BaseField
        v-slot="field"
        label="Email"
        :error="fieldErrors.email"
      >
        <TextInput
          :id="field.id"
          v-model="form.email"
          type="email"
          autocomplete="username"
          inputmode="email"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>

      <BaseField
        v-slot="field"
        label="Kata sandi"
        :error="fieldErrors.password"
      >
        <TextInput
          :id="field.id"
          v-model="form.password"
          type="password"
          autocomplete="current-password"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>

      <div class="mt-2 flex flex-col-reverse gap-3 md:flex-row md:items-center md:justify-between">
        <RouterLink
          :to="{ name: 'lupa-kata-sandi' }"
          class="inline-flex h-11 items-center text-sm text-primer underline-offset-2 hover:underline"
        >
          Lupa kata sandi?
        </RouterLink>
        <BaseButton
          type="submit"
          :loading="submitting"
          loading-text="Memeriksa…"
          class="max-md:w-full"
        >
          Masuk
        </BaseButton>
      </div>
    </form>

    <p class="mt-6 text-base text-teks-lembut">
      Sekolah atau kampus mitra yang belum punya akun?
      <RouterLink
        :to="{ name: 'daftar-sekolah' }"
        class="inline-flex min-h-11 items-center text-primer underline underline-offset-2"
      >
        Daftarkan akun sekolah
      </RouterLink>
    </p>
    <p class="text-base text-teks-lembut">
      Ingin tahu penempatan PKL yang sedang dibuka?
      <RouterLink
        :to="{ name: 'beranda-publik', hash: '#lowongan' }"
        class="inline-flex min-h-11 items-center text-primer underline underline-offset-2"
      >
        Lihat lowongan PKL
      </RouterLink>
    </p>
    <p class="text-base text-teks-lembut">
      Siswa yang belum membuat kata sandi atau tautannya sudah tidak berlaku?
      <RouterLink
        :to="{ name: 'lupa-kata-sandi' }"
        class="inline-flex min-h-11 items-center text-primer underline underline-offset-2"
      >
        Minta tautan kata sandi
      </RouterLink>
    </p>
  </div>
</template>
