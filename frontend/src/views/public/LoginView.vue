<script setup>
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import TextInput from '../../components/TextInput.vue';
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
  return null;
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
