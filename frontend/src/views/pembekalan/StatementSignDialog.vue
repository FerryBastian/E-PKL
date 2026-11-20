<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { saveBlob } from '../../api/files';
import { getAttendeeStatement, getAttendeeStatementPdf, signAttendeeStatement } from '../../api/orientations';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SignaturePad from '../../components/SignaturePad.vue';
import StateMessage from '../../components/StateMessage.vue';
import { useToastStore } from '../../stores/toast';

// Surat pernyataan PKL ditandatangani peserta saat pembekalan (permintaan klien 2026-11-20). Suratnya tampil sebagai PDF
// di penampil yang sama seperti dokumen lain (permintaan pengguna: bukan tiruan surat dari kode), lalu di bawahnya kotak
// tanda tangan dan tombol Bubuhkan tanda tangan. Hasilnya masuk ke dokumen peserta di Data Diri PKL.
const props = defineProps({
  sessionId: { type: Number, required: true },
  attendee: { type: Object, default: null },
});
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['signed']);
const toast = useToastStore();

const page = ref({ state: 'loading', info: null, message: '' });
const pdf = ref({ blob: null, url: '' });
const signature = ref(null);
const saving = ref(false);
const error = ref('');
// Peramban HP tertentu tidak punya penampil PDF; suratnya diunduh untuk dibaca (sama dengan FilePreviewDialog).
const canShowPdf = typeof navigator === 'undefined' || navigator.pdfViewerEnabled !== false;

function release() {
  if (pdf.value.url) URL.revokeObjectURL(pdf.value.url);
  pdf.value = { blob: null, url: '' };
}
onBeforeUnmount(release);

let ticket = 0;
async function load() {
  const current = ++ticket;
  release();
  signature.value = null;
  error.value = '';
  page.value = { state: 'loading', info: null, message: '' };
  const participantId = props.attendee.participant.id;
  try {
    const [info, blob] = await Promise.all([getAttendeeStatement(props.sessionId, participantId), getAttendeeStatementPdf(props.sessionId, participantId)]);
    if (current !== ticket) return;
    pdf.value = { blob, url: canShowPdf ? URL.createObjectURL(blob) : '' };
    page.value = { state: 'ready', info, message: '' };
  } catch (err) {
    if (current === ticket) page.value = { state: 'error', info: null, message: err.message };
  }
}
watch(open, (value) => {
  if (value && props.attendee) load();
  else release();
}, { immediate: true });

const download = () => saveBlob(pdf.value.blob, `Surat pernyataan ${props.attendee.participant.nama}.pdf`);

async function sign() {
  if (!signature.value) {
    error.value = 'Bubuhkan tanda tangan di kotak dulu.';
    return;
  }
  saving.value = true;
  error.value = '';
  try {
    const session = await signAttendeeStatement(props.sessionId, props.attendee.participant.id, signature.value);
    toast.success(`Surat pernyataan ${props.attendee.participant.nama} ditandatangani dan masuk ke data diri peserta.`);
    emit('signed', session);
    open.value = false;
  } catch (err) {
    error.value = err.details?.[0]?.message ?? err.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseDialog
    v-model:open="open"
    size="xl"
    :dirty="Boolean(signature) && !saving"
    :title="attendee ? `Surat pernyataan ${attendee.participant.nama}` : 'Surat pernyataan'"
  >
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat surat pernyataan…"
    />
    <StateMessage
      v-else-if="page.state === 'error'"
      kind="error"
      :message="page.message"
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>

    <div
      v-else
      class="flex flex-col gap-6"
    >
      <InlineAlert
        v-if="page.info.suratPernyataan"
        tone="info"
      >
        Peserta ini sudah punya surat pernyataan. Tanda tangan baru menggantinya.
      </InlineAlert>

      <iframe
        v-if="pdf.url"
        :src="pdf.url"
        :title="`Surat pernyataan ${attendee.participant.nama}`"
        class="h-[calc(100dvh-18rem)] min-h-96 w-full rounded-md border border-garis bg-permukaan"
      />
      <div
        v-else
        class="flex flex-col items-start gap-3 rounded-md border border-garis bg-permukaan p-4"
      >
        <p class="text-base text-teks-lembut">
          Browser ini tidak bisa menampilkan PDF di sini. Unduh suratnya, minta peserta membacanya, lalu kembali ke sini untuk tanda tangan.
        </p>
        <BaseButton
          variant="secondary"
          @click="download"
        >
          Unduh surat
        </BaseButton>
      </div>

      <!-- Tanda tangan di bawah surat: dibubuhkan setelah peserta selesai membaca. -->
      <section
        class="flex flex-col gap-3 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
        aria-labelledby="judul-tanda-tangan-surat"
      >
        <div>
          <h3
            id="judul-tanda-tangan-surat"
            class="text-lg font-semibold"
          >
            Tanda tangan peserta
          </h3>
          <p
            id="petunjuk-tanda-tangan-surat"
            class="text-sm text-teks-lembut"
          >
            Setelah surat selesai dibaca, {{ page.info.nama }} menandatangani di kotak ini. Tanda tangannya tercetak di kolom "Yang membuat pernyataan", bertanggal {{ page.info.tanggal }}.
          </p>
        </div>
        <SignaturePad
          id="tanda-tangan-surat"
          v-model="signature"
          :invalid="Boolean(error)"
          described-by="petunjuk-tanda-tangan-surat"
        />
        <InlineAlert
          v-if="page.info.kehadiran !== 'hadir'"
          tone="warn"
        >
          Catat peserta hadir dulu sebelum menandatangani surat pernyataan.
        </InlineAlert>
        <p
          v-if="error"
          class="text-sm text-bahaya"
          role="alert"
        >
          {{ error }}
        </p>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="open = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            :disabled="page.info.kehadiran !== 'hadir'"
            :loading="saving"
            loading-text="Menyimpan…"
            @click="sign"
          >
            Bubuhkan tanda tangan
          </BaseButton>
        </div>
      </section>
    </div>
  </BaseDialog>
</template>
