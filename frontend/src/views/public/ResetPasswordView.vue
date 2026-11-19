<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import PasswordInput from '../../components/PasswordInput.vue';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

const auth = useAuthStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''));

const form = reactive({ password: '', confirm: '' });
const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const tokenInvalid = ref(false);
const submitting = ref(false);

async function submit() {
  errors.value = {};
  formError.value = '';
  if (form.password.length < 8) errors.value.password = 'Kata sandi minimal 8 karakter.';
  if (form.confirm !== form.password) errors.value.confirm = 'Kata sandi tidak sama. Ketik ulang kata sandi yang sama.';
  if (Object.keys(errors.value).length) return;

  submitting.value = true;
  try {
    if (await auth.resetPassword(token.value, form.password)) {
      toast.success('Kata sandi tersimpan. Anda sudah masuk.');
      router.replace('/');
    } else {
      router.replace({ name: 'masuk', query: { alasan: 'sandi-baru' } });
    }
  } catch (error) {
    if (error.code === 'TOKEN_INVALID' || error.details?.some((d) => d.field === 'token')) tokenInvalid.value = true;
    else if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="max-w-md">
    <template v-if="!token || tokenInvalid">
      <InlineAlert
        tone="bahaya"
        title="Tautan tidak dapat dipakai"
      >
        {{ tokenInvalid
          ? 'Tautan ini sudah tidak berlaku atau sudah pernah dipakai. Minta tautan baru untuk mengatur ulang kata sandi.'
          : 'Tautan tidak lengkap. Buka lagi tautan dari email, atau minta tautan baru.' }}
      </InlineAlert>
      <RouterLink
        :to="{ name: 'lupa-kata-sandi' }"
        class="mt-6 inline-flex h-11 items-center text-sm text-tautan underline-offset-2 hover:underline"
      >
        Minta tautan baru
      </RouterLink>
    </template>

    <form
      v-else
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
        label="Kata sandi baru"
        hint="Minimal 8 karakter."
        :error="errors.password"
      >
        <PasswordInput
          :id="field.id"
          v-model="form.password"
          autocomplete="new-password"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <BaseField
        v-slot="field"
        label="Ulangi kata sandi baru"
        :error="errors.confirm"
      >
        <PasswordInput
          :id="field.id"
          v-model="form.confirm"
          autocomplete="new-password"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <div class="mt-2 flex md:justify-end">
        <BaseButton
          type="submit"
          :loading="submitting"
          loading-text="Menyimpan…"
          class="max-md:w-full"
        >
          Simpan kata sandi
        </BaseButton>
      </div>
    </form>
  </div>
</template>
