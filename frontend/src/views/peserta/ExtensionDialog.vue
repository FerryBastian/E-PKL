<script setup>
import { reactive, watch } from 'vue';
import { createExtension } from '../../api/extensions';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate } from '../../lib/format';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Pengajuan perpanjangan PKL, dipakai detail Master Data (HRD) dan Peserta divisi (Divisi). Diajukan HRD: menunggu
// persetujuan Divisi lalu HRD. Diajukan Divisi: persetujuan Divisi dianggap sudah diberikan, langsung menunggu HRD.
const props = defineProps({ participant: { type: Object, default: null } });
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['done']);
const auth = useAuthStore();
const toast = useToastStore();
const byDivisi = auth.hasRole('divisi');

const ext = reactive({ tanggalSelesaiBaru: '', alasan: '', saving: false, error: '', errors: {} });
watch(open, (value) => {
  if (value) Object.assign(ext, { tanggalSelesaiBaru: '', alasan: '', saving: false, error: '', errors: {} });
});
async function save() {
  ext.saving = true;
  ext.error = '';
  ext.errors = {};
  try {
    const { message } = await createExtension({ participantId: props.participant.id, tanggalSelesaiBaru: ext.tanggalSelesaiBaru, alasan: ext.alasan });
    toast.success(`${message} Menunggu persetujuan ${byDivisi ? 'HRD' : 'Divisi'}.`);
    open.value = false;
    emit('done');
  } catch (error) {
    if (error.details) ext.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else ext.error = error.message;
  } finally {
    ext.saving = false;
  }
}
</script>

<template>
  <BaseDialog
    v-model:open="open"
    title="Ajukan perpanjangan PKL"
    :dirty="Boolean(ext.tanggalSelesaiBaru || ext.alasan) && !ext.saving"
  >
    <form
      class="flex flex-col gap-4"
      novalidate
      @submit.prevent="save"
    >
      <p class="text-base text-teks">
        <template v-if="byDivisi">
          Perpanjangan {{ participant?.nama }} langsung diteruskan ke HRD. Setelah disetujui, tanggal selesai berubah dan surat perpanjangan dikirim ke peserta dan sekolah.
        </template>
        <template v-else>
          Perpanjangan perlu disetujui Divisi lalu HRD. Setelah disetujui, tanggal selesai berubah dan surat perpanjangan dikirim ke peserta dan sekolah.
        </template>
      </p>
      <InlineAlert
        v-if="ext.error"
        tone="bahaya"
      >
        {{ ext.error }}
      </InlineAlert>
      <BaseField
        v-slot="field"
        label="Tanggal selesai baru"
        :hint="participant ? `Sekarang ${formatDate(participant.tanggalSelesai)}.` : ''"
        :error="ext.errors.tanggalSelesaiBaru"
      >
        <TextInput
          :id="field.id"
          v-model="ext.tanggalSelesaiBaru"
          type="date"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <BaseField
        v-slot="field"
        label="Alasan perpanjangan"
        :error="ext.errors.alasan"
      >
        <TextArea
          :id="field.id"
          v-model="ext.alasan"
          :rows="3"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <BaseButton
          variant="text"
          @click="open = false"
        >
          Batal
        </BaseButton>
        <BaseButton
          type="submit"
          :loading="ext.saving"
          loading-text="Mengajukan…"
        >
          Ajukan perpanjangan
        </BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>
