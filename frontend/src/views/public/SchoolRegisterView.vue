<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { registerSchool } from '../../api/auth';
import { publicSchools } from '../../api/public';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';

const schools = ref({ state: 'loading', items: [] });
onMounted(async () => {
  try {
    schools.value = { state: 'ready', items: (await publicSchools()).map((s) => ({ value: s.id, label: s.name })) };
  } catch {
    schools.value = { state: 'error', items: [] };
  }
});

const form = reactive({ schoolId: null, name: '', email: '', phone: '', password: '', confirm: '' });
const errors = ref({});
const formError = ref('');
const done = ref('');
const saving = ref(false);
const ids = { schoolId: 'r-sekolah', name: 'r-nama', email: 'r-email', phone: 'r-hp', password: 'r-sandi', confirm: 'r-ulang' };
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: ids[field] ?? 'r-nama', message })));

async function submit() {
  errors.value = {};
  formError.value = '';
  if (form.password !== form.confirm) {
    errors.value = { confirm: 'Kata sandi tidak sama. Ketik ulang kata sandi yang sama.' };
    return;
  }
  saving.value = true;
  try {
    const { message } = await registerSchool({ schoolId: form.schoolId, name: form.name, email: form.email, phone: form.phone, password: form.password });
    done.value = message;
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="max-w-xl">
    <template v-if="done">
      <InlineAlert
        tone="sukses"
        title="Periksa email Anda"
      >
        {{ done }} Setelah email terverifikasi, HRD memeriksa pendaftaran Anda dan kami mengirim email lagi setelah akun disetujui.
      </InlineAlert>
      <RouterLink
        :to="{ name: 'masuk' }"
        class="mt-6 inline-flex h-11 items-center text-sm text-primer underline-offset-2 hover:underline"
      >
        Kembali ke halaman masuk
      </RouterLink>
    </template>

    <template v-else>
      <p class="mb-6 max-w-prose text-base text-teks-lembut">
        Akun sekolah dipakai untuk mendaftarkan beberapa siswa sekaligus dan memantau statusnya. Hanya sekolah yang sudah memiliki MOU aktif dengan perusahaan yang bisa mendaftar. Akun aktif setelah email diverifikasi dan disetujui HRD.
      </p>
      <StateMessage
        v-if="schools.state === 'loading'"
        kind="loading"
        message="Memuat daftar sekolah…"
      />
      <StateMessage
        v-else-if="schools.state === 'error'"
        kind="error"
        message="Daftar sekolah tidak dapat dimuat. Periksa koneksi lalu muat ulang halaman."
      />
      <InlineAlert
        v-else-if="!schools.items.length"
        tone="info"
      >
        Belum ada sekolah dengan MOU aktif. Hubungi HRD perusahaan untuk menjalin MOU terlebih dulu.
      </InlineAlert>
      <form
        v-else
        class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
        novalidate
        @submit.prevent="submit"
      >
        <ErrorSummary :errors="summary" />
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>
        <BaseField
          :id="ids.schoolId"
          v-slot="field"
          label="Sekolah atau kampus"
          hint="Hanya sekolah dengan MOU aktif yang tampil di daftar ini."
          :error="errors.schoolId"
        >
          <SelectInput
            :id="field.id"
            v-model="form.schoolId"
            :options="schools.items"
            placeholder="Pilih sekolah"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.name"
          v-slot="field"
          label="Nama lengkap Anda"
          :error="errors.name"
        >
          <TextInput
            :id="field.id"
            v-model="form.name"
            autocomplete="name"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.email"
          v-slot="field"
          label="Email"
          hint="Gunakan email resmi sekolah jika ada. Tautan verifikasi dikirim ke email ini."
          :error="errors.email"
        >
          <TextInput
            :id="field.id"
            v-model="form.email"
            type="email"
            inputmode="email"
            autocomplete="email"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.phone"
          v-slot="field"
          label="Nomor HP atau WhatsApp"
          :error="errors.phone"
        >
          <TextInput
            :id="field.id"
            v-model="form.phone"
            type="tel"
            inputmode="tel"
            autocomplete="tel"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.password"
          v-slot="field"
          label="Kata sandi"
          hint="Minimal 8 karakter."
          :error="errors.password"
        >
          <TextInput
            :id="field.id"
            v-model="form.password"
            type="password"
            autocomplete="new-password"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.confirm"
          v-slot="field"
          label="Ulangi kata sandi"
          :error="errors.confirm"
        >
          <TextInput
            :id="field.id"
            v-model="form.confirm"
            type="password"
            autocomplete="new-password"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="mt-2 flex flex-col-reverse gap-3 md:flex-row md:items-center md:justify-between">
          <RouterLink
            :to="{ name: 'masuk' }"
            class="inline-flex h-11 items-center text-sm text-primer underline-offset-2 hover:underline"
          >
            Sudah punya akun? Masuk
          </RouterLink>
          <BaseButton
            type="submit"
            :loading="saving"
            loading-text="Mendaftarkan…"
            class="max-md:w-full"
          >
            Daftarkan akun sekolah
          </BaseButton>
        </div>
      </form>
    </template>
  </div>
</template>
