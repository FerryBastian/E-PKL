<script setup>
import { ref } from 'vue';
import { forgotPassword } from '../../api/auth';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import TextInput from '../../components/TextInput.vue';
import { useToastStore } from '../../stores/toast';

const email = ref('');
const toast = useToastStore();
const emailError = ref('');
const formError = ref('');
const sentMessage = ref('');
const submitting = ref(false);

async function submit() {
  emailError.value = '';
  formError.value = '';
  submitting.value = true;
  try {
    const { message } = await forgotPassword(email.value);
    sentMessage.value = message;
    toast.success('Permintaan atur ulang kata sandi terkirim.');
  } catch (error) {
    if (error.details) emailError.value = error.details.find((d) => d.field === 'email')?.message ?? error.message;
    else formError.value = error.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="max-w-md">
    <template v-if="sentMessage">
      <InlineAlert
        tone="sukses"
        title="Periksa email Anda"
      >
        {{ sentMessage }} Tautan hanya bisa dipakai sekali. Jika tidak ada di kotak masuk, periksa folder spam.
      </InlineAlert>
      <RouterLink
        :to="{ name: 'masuk' }"
        class="mt-6 inline-flex h-11 items-center text-sm text-tautan underline-offset-2 hover:underline"
      >
        Kembali ke halaman masuk
      </RouterLink>
    </template>

    <template v-else>
      <p class="mb-6 max-w-prose text-base text-teks-lembut">
        Masukkan email akun Anda. Kami kirim tautan untuk membuat kata sandi baru.
      </p>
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
          :error="emailError"
        >
          <TextInput
            :id="field.id"
            v-model="email"
            type="email"
            autocomplete="email"
            inputmode="email"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="mt-2 flex flex-col-reverse gap-3 md:flex-row md:items-center md:justify-between">
          <RouterLink
            :to="{ name: 'masuk' }"
            class="inline-flex h-11 items-center text-sm text-tautan underline-offset-2 hover:underline"
          >
            Kembali ke halaman masuk
          </RouterLink>
          <BaseButton
            type="submit"
            :loading="submitting"
            loading-text="Mengirim…"
            class="max-md:w-full"
          >
            Kirim tautan
          </BaseButton>
        </div>
      </form>
    </template>
  </div>
</template>
