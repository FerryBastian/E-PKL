<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { photoFromSource } from '../lib/chat-photo';
import BaseButton from './BaseButton.vue';
import BaseDialog from './BaseDialog.vue';
import InlineAlert from './InlineAlert.vue';

// Kamera di dalam aplikasi untuk perangkat tanpa aplikasi kamera bawaan, seperti laptop. Hasilnya bisa dilihat dulu sebelum
// dipakai. Kamera hanya menyala selama dialog terbuka; lampu kamera yang tetap menyala akan terasa seperti diawasi.
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['captured', 'pick-file']);

const CONSTRAINTS = { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } };
const ERRORS = {
  NotAllowedError: 'Izin kamera ditolak. Izinkan kamera di pengaturan browser, lalu coba lagi.',
  NotFoundError: 'Kamera tidak ditemukan di perangkat ini.',
  NotReadableError: 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.',
};
const UNSUPPORTED = 'Browser ini tidak bisa membuka kamera. Kamera hanya bisa dipakai lewat alamat https.';

const video = ref(null);
const state = ref('starting');
const error = ref('');
const photo = ref(null);
const taking = ref(false);
const title = computed(() => (photo.value ? 'Periksa foto' : 'Ambil foto'));

const release = (stream) => stream?.getTracks().forEach((track) => track.stop());
function discardPhoto() {
  if (photo.value) URL.revokeObjectURL(photo.value.url);
  photo.value = null;
}

// Izin bisa dijawab sesudah dialog ditutup, jadi hanya percobaan terakhir yang boleh memakai kameranya.
let active = null;
let attempt = 0;
function stop() {
  attempt += 1;
  release(active);
  active = null;
  if (video.value) video.value.srcObject = null;
  discardPhoto();
}
async function start() {
  stop();
  const ticket = attempt;
  state.value = 'starting';
  error.value = '';
  if (!navigator.mediaDevices?.getUserMedia) {
    state.value = 'error';
    error.value = UNSUPPORTED;
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
    if (ticket !== attempt) {
      release(stream);
      return;
    }
    active = stream;
    await nextTick();
    video.value.srcObject = stream;
    await video.value.play();
    if (ticket === attempt) state.value = 'live';
  } catch (failure) {
    if (ticket !== attempt) return;
    state.value = 'error';
    error.value = ERRORS[failure.name] ?? 'Kamera tidak dapat dibuka. Coba lagi.';
  }
}
watch(open, (value) => (value ? start() : stop()), { immediate: true });
onBeforeUnmount(stop);

async function take() {
  taking.value = true;
  const file = await photoFromSource(video.value, video.value.videoWidth, video.value.videoHeight);
  taking.value = false;
  if (!file) {
    error.value = 'Foto tidak dapat disimpan. Coba lagi.';
    return;
  }
  error.value = '';
  photo.value = { file, url: URL.createObjectURL(file) };
}
function use() {
  emit('captured', photo.value.file);
  open.value = false;
}
function pickFile() {
  emit('pick-file');
  open.value = false;
}
</script>

<template>
  <BaseDialog
    v-model:open="open"
    :title="title"
    size="media"
  >
    <div class="flex flex-col gap-3">
      <InlineAlert
        v-if="error"
        tone="bahaya"
      >
        {{ error }}
      </InlineAlert>
      <div
        v-show="state !== 'error'"
        class="relative overflow-hidden rounded-md bg-nav"
      >
        <video
          v-show="!photo"
          ref="video"
          class="mx-auto max-h-[calc(100dvh-14rem)] min-h-48 w-full object-contain"
          aria-label="Tampilan kamera"
          autoplay
          muted
          playsinline
        />
        <img
          v-if="photo"
          :src="photo.url"
          alt="Hasil foto"
          class="mx-auto max-h-[calc(100dvh-14rem)] w-full object-contain"
        >
        <p
          v-if="state === 'starting'"
          class="absolute inset-0 flex items-center justify-center px-4 text-center text-base text-nav-teks"
          role="status"
        >
          Membuka kamera…
        </p>
      </div>
    </div>
    <template #footer>
      <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <template v-if="state === 'error'">
          <BaseButton
            variant="secondary"
            @click="pickFile"
          >
            Pilih file
          </BaseButton>
          <BaseButton @click="start">
            Coba lagi
          </BaseButton>
        </template>
        <template v-else-if="photo">
          <BaseButton
            variant="secondary"
            @click="discardPhoto"
          >
            Ulangi
          </BaseButton>
          <BaseButton @click="use">
            Gunakan foto
          </BaseButton>
        </template>
        <template v-else>
          <BaseButton
            variant="secondary"
            @click="open = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            :disabled="state !== 'live' || taking"
            @click="take"
          >
            Ambil foto
          </BaseButton>
        </template>
      </div>
    </template>
  </BaseDialog>
</template>
