<script setup>
import { onMounted, reactive, ref } from 'vue';
import { approveSchoolAccount, listPendingSchoolAccounts, rejectSchoolAccount } from '../../api/users';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import { formatDateTime } from '../../lib/format';
import { useToastStore } from '../../stores/toast';

const toast = useToastStore();
const list = ref({ state: 'loading', items: [] });
async function load() {
  list.value = { ...list.value, state: 'loading' };
  try {
    list.value = { state: 'ready', items: await listPendingSchoolAccounts() };
  } catch {
    list.value = { state: 'error', items: [] };
  }
}
onMounted(load);

// Setujui dan tolak sama-sama lewat dialog: persetujuan memberi akun ini hak mengirim data siswa atas nama sekolah.
const dialog = ref(false);
const action = reactive({ kind: 'approve', account: null, alasan: '', saving: false, error: '', fieldError: '' });
function open(kind, account) {
  Object.assign(action, { kind, account, alasan: '', saving: false, error: '', fieldError: '' });
  dialog.value = true;
}
async function confirm() {
  action.saving = true;
  action.error = '';
  action.fieldError = '';
  try {
    if (action.kind === 'approve') await approveSchoolAccount(action.account.id);
    else await rejectSchoolAccount(action.account.id, action.alasan);
    toast.success(action.kind === 'approve' ? `Akun ${action.account.name} disetujui.` : `Akun ${action.account.name} ditolak.`);
    dialog.value = false;
    await load();
  } catch (error) {
    if (error.details) action.fieldError = error.details[0].message;
    else action.error = error.message;
  } finally {
    action.saving = false;
  }
}
</script>

<template>
  <div class="flex max-w-4xl flex-col gap-4 lg:gap-6">
    <p class="max-w-prose text-base text-teks-lembut">
      Akun sekolah yang mendaftar sendiri dan emailnya sudah terverifikasi. Pastikan pendaftar benar pihak sekolah tersebut, misalnya dengan menghubungi sekolah lewat kontak di data sekolah, sebelum menyetujui.
    </p>
    <section
      aria-label="Akun sekolah menunggu persetujuan"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat akun yang menunggu persetujuan…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
      <StateMessage
        v-else-if="!list.items.length"
        kind="empty"
        message="Tidak ada akun sekolah yang menunggu persetujuan."
      />
      <ul
        v-else
        class="divide-y divide-garis"
      >
        <li
          v-for="account in list.items"
          :key="account.id"
          class="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6"
        >
          <div class="flex flex-col gap-0.5">
            <span class="font-medium text-teks">{{ account.name }}</span>
            <span class="text-sm text-teks">{{ account.school?.name }}</span>
            <span class="break-all text-sm text-teks-lembut">{{ account.email }}<template v-if="account.phone">, {{ account.phone }}</template></span>
            <span class="text-xs tabular-nums text-teks-samar">Email terverifikasi {{ formatDateTime(account.emailVerifiedAt) }}</span>
          </div>
          <div class="flex flex-col gap-2 sm:flex-row">
            <BaseButton
              variant="secondary"
              @click="open('approve', account)"
            >
              Setujui
            </BaseButton>
            <BaseButton
              variant="text"
              @click="open('reject', account)"
            >
              Tolak
            </BaseButton>
          </div>
        </li>
      </ul>
    </section>

    <BaseDialog
      v-model:open="dialog"
      :title="action.kind === 'approve' ? 'Setujui akun sekolah' : 'Tolak akun sekolah'"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirm"
      >
        <p class="text-base text-teks">
          <template v-if="action.kind === 'approve'">
            {{ action.account?.name }} akan bisa masuk dan mendaftarkan siswa atas nama {{ action.account?.school?.name }}.
          </template>
          <template v-else>
            {{ action.account?.name }} tidak bisa masuk. Alasan dikirim ke {{ action.account?.email }}.
          </template>
        </p>
        <InlineAlert
          v-if="action.error"
          tone="bahaya"
        >
          {{ action.error }}
        </InlineAlert>
        <BaseField
          v-if="action.kind === 'reject'"
          v-slot="field"
          label="Alasan penolakan"
          :error="action.fieldError"
        >
          <TextArea
            :id="field.id"
            v-model="action.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="dialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :variant="action.kind === 'approve' ? 'primary' : 'danger'"
            :loading="action.saving"
            loading-text="Menyimpan…"
          >
            {{ action.kind === 'approve' ? 'Setujui akun' : 'Tolak akun' }}
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
