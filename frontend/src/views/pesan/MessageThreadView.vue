<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import Attachment from '@carbon/icons/es/attachment/20';
import Camera from '@carbon/icons/es/camera/20';
import Checkmark from '@carbon/icons/es/checkmark/16';
import CheckmarkDouble from '@carbon/icons/es/checkmark--double/16';
import Close from '@carbon/icons/es/close/16';
import DocumentIcon from '@carbon/icons/es/document/20';
import Send from '@carbon/icons/es/send/20';
import TrashCan from '@carbon/icons/es/trash-can/16';
import { deleteChatMessage, getMyChat, getThread, replyThread, sendMyMessage, signalTyping } from '../../api/messages';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import CameraDialog from '../../components/CameraDialog.vue';
import ChatAttachment from '../../components/ChatAttachment.vue';
import EmojiPicker from '../../components/EmojiPicker.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';
import { subscribeChat, subscribeTyping } from '../../lib/chat-events';
import { CHAT_ACCEPT, MAX_FILES_PER_SEND, chatFileError, isImage } from '../../lib/chat-files';
import { compressPhoto, shrinkImage } from '../../lib/chat-photo';
import { dateKey, formatClock, formatDateLong, formatDateTime } from '../../lib/format';
import { today } from '../../lib/today';
import { loadUploadRules } from '../../lib/upload-rules';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Panel chat instansi dengan HRD, dipakai kedua sisi. Instansi membuka percakapan instansinya sendiri (Chat HRD); HRD
// membuka percakapan instansi yang dipilih di Pesan instansi (rute anak). Pesan pihak akun ini di kanan berlatar primer,
// pihak lain di kiri; nama penulis ditulis di awal rangkaian, karena satu pihak bisa terdiri dari beberapa akun. Pesan
// baru dan centang datang lewat SSE (lib/chat-events) selama tab terlihat, dan membuka chat menandai pesan terbaca untuk
// pihak akun ini. Tab di latar belakang tidak mengambil data, supaya tidak dihitung membaca.
// Pesan sendiri bercentang satu saat terkirim dan dua saat sudah dibaca pihak lain. Pengirim bisa menghapus pesannya;
// yang tersisa hanya tanda "Pesan dihapus" dengan warna netral di kedua sisi.
const emit = defineEmits(['changed']);
const route = useRoute();
const auth = useAuthStore();
const toast = useToastStore();
const isStaff = auth.hasRole('admin', 'hrd');

const page = ref({ state: 'loading', data: null });
const reply = ref('');
const replyError = ref('');
const sending = ref(false);
const scroller = ref(null);
const composer = ref(null);
const fileInput = ref(null);
const cameraInput = ref(null);
const cameraOpen = ref(false);
const emojiPicker = ref(null);

// File yang menunggu dikirim. Satu file satu pesan seperti aplikasi chat pada umumnya; keterangan ikut file pertama.
const pending = ref([]);
const dragging = ref(false);
let nextPendingId = 1;
const canSend = computed(() => !sending.value && Boolean(reply.value.trim() || pending.value.length));
function discardPending(id) {
  const item = pending.value.find((p) => p.id === id);
  if (item?.url) URL.revokeObjectURL(item.url);
  pending.value = pending.value.filter((p) => p.id !== id);
}
function clearPending() {
  pending.value.forEach((p) => p.url && URL.revokeObjectURL(p.url));
  pending.value = [];
}
async function addFiles(list) {
  const { maxSizeMb, maxImageSizeMb = maxSizeMb } = await loadUploadRules().catch(() => ({ maxSizeMb: 5, maxImageSizeMb: 1 }));
  const problems = [];
  for (const picked of list) {
    if (pending.value.length >= MAX_FILES_PER_SEND) {
      problems.push(`Maksimal ${MAX_FILES_PER_SEND} file sekali kirim.`);
      break;
    }
    // Foto JPG yang melebihi batas gambar dikecilkan dulu sebelum dinilai.
    const file = await shrinkImage(picked, maxImageSizeMb * 1024 * 1024);
    const problem = chatFileError(file, maxSizeMb, maxImageSizeMb);
    if (problem) problems.push(problem);
    else pending.value.push({ id: nextPendingId++, file, url: isImage(file.type) ? URL.createObjectURL(file) : null });
  }
  replyError.value = problems.join(' ');
}
function onPick(event) {
  addFiles([...event.target.files]);
  event.target.value = '';
}
// Layar sentuh memakai aplikasi kamera bawaan, yang lebih tajam dan fokusnya lebih baik untuk dokumen; perangkat lain memakai
// kamera di dalam aplikasi. Hasilnya masuk ke file yang menunggu, jadi bisa diberi keterangan atau dibatalkan sebelum terkirim.
function openCamera() {
  if (window.matchMedia('(pointer: coarse)').matches) cameraInput.value.click();
  else cameraOpen.value = true;
}
async function onCameraPick(event) {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) addFiles([await compressPhoto(file)]);
}
function onPaste(event) {
  const files = [...(event.clipboardData?.files ?? [])];
  if (!files.length) return;
  event.preventDefault();
  addFiles(files);
}
function onDrop(event) {
  dragging.value = false;
  const files = [...(event.dataTransfer?.files ?? [])];
  if (files.length) addFiles(files);
}

const fetchChat = () => (isStaff ? getThread(route.params.id) : getMyChat());
const partnerReadAt = (data) => (isStaff ? data.instansiReadAt : data.hrdReadAt);
// Pesan yang dihapus tetap dihitung, jadi jumlah terhapus ikut dibandingkan supaya tandanya sampai ke pihak lain.
const snapshot = (data) => [data.messages.length, data.messages.filter((m) => m.deletedAt).length, data.status, partnerReadAt(data)].join();
const nearBottom = () => !scroller.value || scroller.value.scrollHeight - scroller.value.scrollTop - scroller.value.clientHeight < 80;
// Dicatat saat digulir, bukan dihitung ulang: gambar yang selesai dimuat menambah tinggi isi tanpa pengguna menggulir,
// jadi perhitungan sesudahnya akan salah menganggap pengguna sedang membaca pesan lama.
const atBottom = ref(true);
const onScroll = () => { atBottom.value = nearBottom(); };
const keepAtBottom = () => { if (atBottom.value) toBottom(); };
async function toBottom() {
  atBottom.value = true;
  await nextTick();
  if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight;
}
// Sinyal mengetik: yang mengetik mengirim paling sering tiap 3 detik, dan penerima menghapus gelembung bila 6 detik tanpa sinyal,
// supaya tab yang tertutup mendadak tidak meninggalkan gelembung selamanya.
const TYPING_SIGNAL_MS = 3000;
const TYPING_EXPIRE_MS = 6000;
let typingSentAt = 0;
const postTyping = (active) => signalTyping(isStaff, page.value.data.id, active).catch(() => {});
function stopTyping() {
  if (!typingSentAt) return;
  typingSentAt = 0;
  postTyping(false);
}
watch(reply, (text) => {
  if (!page.value.data?.id) return;
  if (!text.trim()) {
    stopTyping();
    return;
  }
  if (Date.now() - typingSentAt < TYPING_SIGNAL_MS) return;
  typingSentAt = Date.now();
  postTyping(true);
});

const typers = ref([]);
const typerTimers = new Map();
const typersLabel = computed(() => typers.value.map((typer) => typer.name).join(', '));
function clearTyper(id) {
  clearTimeout(typerTimers.get(id));
  typerTimers.delete(id);
  typers.value = typers.value.filter((typer) => typer.id !== id);
}
function clearTypers() {
  typerTimers.forEach((timer) => clearTimeout(timer));
  typerTimers.clear();
  typers.value = [];
}
function onTyping({ threadId, typing }) {
  if (threadId !== page.value.data?.id) return;
  clearTyper(typing.id);
  if (!typing.active) return;
  typers.value = [...typers.value, { id: typing.id, name: typing.name }];
  typerTimers.set(typing.id, setTimeout(() => clearTyper(typing.id), TYPING_EXPIRE_MS));
  keepAtBottom();
}

// Beberapa event bisa berurutan rapat, jadi hanya respons dari permintaan terakhir yang dipakai.
let latest = 0;
async function load({ quiet = false } = {}) {
  const stick = !quiet || atBottom.value;
  const before = page.value.data;
  const ticket = ++latest;
  try {
    const data = await fetchChat();
    if (ticket !== latest) return;
    if (quiet && before && snapshot(data) === snapshot(before)) return;
    page.value = { state: 'ready', data };
    clearTyper(data.messages.at(-1)?.author.id);
    if (stick) toBottom();
  } catch (error) {
    if (!quiet && ticket === latest) page.value = { state: error.status === 404 ? 'missing' : 'error', data: null, message: error.message };
  }
}
watch(() => route.params.id, () => {
  stopTyping();
  clearTypers();
  page.value = { state: 'loading', data: null };
  reply.value = '';
  replyError.value = '';
  // File yang disiapkan untuk satu instansi tidak boleh ikut terkirim ke instansi lain.
  clearPending();
  load();
}, { immediate: true });

let stale = false;
function refresh() {
  stale = document.visibilityState !== 'visible' || sending.value || !page.value.data;
  if (!stale) load({ quiet: true });
}
const onVisibility = () => { if (document.visibilityState === 'visible') refresh(); };
let stopEvents = null;
let stopTypingEvents = null;
onMounted(() => {
  stopEvents = subscribeChat(isStaff, (threadId) => {
    if (!isStaff || threadId === undefined || threadId === Number(route.params.id)) refresh();
  });
  stopTypingEvents = subscribeTyping(onTyping);
  document.addEventListener('visibilitychange', onVisibility);
});
onBeforeUnmount(() => {
  stopTyping();
  clearTypers();
  stopEvents();
  stopTypingEvents();
  clearPending();
  document.removeEventListener('visibilitychange', onVisibility);
});

const t = computed(() => page.value.data);
// Instansi diberi keterangan (HRD) di belakang nama, seperti nama pengirim balasan HRD di chatnya.
const readNote = computed(() => {
  const name = t.value.handler ? `${t.value.handler.name}${isStaff ? '' : ' (HRD)'}` : 'HRD';
  return `Dibaca oleh ${name} pada ${formatDateTime(t.value.handledAt)}`;
});
const fromHrd = (m) => m.author.role !== 'pemohon';
const mine = (m) => fromHrd(m) === isStaff;
const byMe = (m) => m.author.id === auth.user?.id;
const filled = (m) => mine(m) && !m.deletedAt;
const readByPartner = (m) => {
  const readAt = partnerReadAt(t.value);
  return Boolean(readAt) && new Date(m.createdAt) <= new Date(readAt);
};

// Pesan dikelompokkan per hari; di dalam hari, pesan berturut-turut dari penulis yang sama dirapatkan.
function dayLabel(value) {
  const key = dateKey(value);
  if (key === today()) return 'Hari ini';
  if (key === dateKey(Date.now() - 86400000)) return 'Kemarin';
  return formatDateLong(key);
}
const days = computed(() => {
  const out = [];
  for (const [i, m] of (t.value?.messages ?? []).entries()) {
    const key = dateKey(m.createdAt);
    if (out.at(-1)?.key !== key) out.push({ key, label: dayLabel(m.createdAt), items: [] });
    const prev = t.value.messages[i - 1];
    const startsRun = !prev || prev.author.id !== m.author.id || dateKey(prev.createdAt) !== key;
    out.at(-1).items.push({ ...m, startsRun, read: readByPartner(m) });
  }
  return out;
});

// Kolom ketik tumbuh mengikuti isinya sampai sekitar enam baris. Dengan keyboard fisik Enter mengirim dan Shift+Enter
// menambah baris; di layar sentuh Enter tetap baris baru dan pesan dikirim dengan tombol Kirim.
function grow() {
  const el = composer.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
}
watch(reply, () => nextTick(grow));
function onKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && window.matchMedia('(pointer: fine)').matches) {
    event.preventDefault();
    send();
  }
}

// Emoji masuk di posisi kursor dan menggantikan teks yang dipilih, seperti mengetik. Fokus kembali ke kolom ketik hanya untuk
// pengguna kursor: pengguna keyboard tetap di panel, dan di layar sentuh keyboard HP tidak dimunculkan.
async function insertEmoji(emoji, { keyboard }) {
  const el = composer.value;
  const { selectionStart: start, selectionEnd: end } = el;
  reply.value = `${reply.value.slice(0, start)}${emoji}${reply.value.slice(end)}`;
  await nextTick();
  el.setSelectionRange(start + emoji.length, start + emoji.length);
  if (!keyboard && window.matchMedia('(pointer: fine)').matches) el.focus();
}

const post = (isi, file) => (isStaff ? replyThread(t.value.id, isi, file) : sendMyMessage(isi, file));
async function send() {
  if (!canSend.value) return;
  emojiPicker.value?.close();
  sending.value = true;
  replyError.value = '';
  try {
    if (!pending.value.length) {
      page.value = { state: 'ready', data: await post(reply.value.trim()) };
      reply.value = '';
    }
    // Satu per satu, supaya file yang gagal tetap menunggu dan yang sudah terkirim tidak terkirim dua kali.
    while (pending.value.length) {
      const [item] = pending.value;
      page.value = { state: 'ready', data: await post(reply.value.trim(), item.file) };
      reply.value = '';
      discardPending(item.id);
    }
    emit('changed');
    toBottom();
  } catch (error) {
    replyError.value = error.details?.find((d) => d.field === 'isi')?.message ?? error.message;
  } finally {
    sending.value = false;
    composer.value?.focus();
    if (stale) refresh();
  }
}

const removal = ref({ open: false, message: null, saving: false, error: '', done: false });
const askRemove = (message) => { removal.value = { open: true, message, saving: false, error: '', done: false }; };
async function confirmRemove() {
  removal.value = { ...removal.value, saving: true, error: '' };
  try {
    page.value = { state: 'ready', data: await deleteChatMessage(isStaff, removal.value.message.id) };
    removal.value = { ...removal.value, open: false, saving: false, done: true };
    emit('changed');
    toast.success('Pesan dihapus.');
  } catch (error) {
    removal.value = { ...removal.value, saving: false, error: error.message };
  }
}
// Tombol pembuka dialog hilang bersama pesannya, jadi fokus keyboard dipindah ke kolom ketik. Di layar sentuh tidak, supaya
// keyboard HP tidak muncul tiba-tiba.
function onRemovalClosed() {
  if (removal.value.done && window.matchMedia('(pointer: fine)').matches) composer.value?.focus();
}
</script>

<template>
  <div
    class="relative flex h-full min-h-0 flex-col"
    data-area-chat
    @dragover.prevent="dragging = page.state === 'ready'"
    @dragleave.self="dragging = false"
    @drop.prevent="onDrop"
  >
    <div
      v-if="dragging"
      class="pointer-events-none absolute inset-2 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-tautan bg-primer-lembut/90 text-base font-semibold text-tautan"
    >
      Lepas file untuk melampirkan
    </div>
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat percakapan…"
    />
    <StateMessage
      v-else-if="page.state !== 'ready'"
      :kind="page.state === 'missing' ? 'empty' : 'error'"
      :message="page.state === 'missing' ? 'Percakapan tidak ditemukan.' : (page.message || 'Percakapan tidak dapat dimuat. Periksa koneksi lalu coba lagi.')"
    >
      <BaseButton
        v-if="page.state === 'error'"
        variant="secondary"
        @click="load()"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>

    <template v-else>
      <header class="flex min-h-16 items-center gap-3 border-b border-garis bg-permukaan px-4 py-3 md:px-6">
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 class="truncate text-base font-semibold md:text-lg">
            <RouterLink
              v-if="isStaff"
              :to="{ name: 'sekolah-detail', params: { id: t.school.id } }"
              class="underline-offset-2 hover:text-tautan hover:underline"
            >
              {{ t.school.name }}
            </RouterLink>
            <template v-else>
              HRD
            </template>
          </h2>
          <p class="truncate text-sm text-teks-lembut">
            {{ isStaff
              ? 'Semua akun instansi ini melihat chat yang sama.'
              : `Semua akun ${t.school.name} melihat chat ini.` }}
          </p>
        </div>
      </header>

      <div
        ref="scroller"
        class="min-h-0 flex-1 overflow-y-auto px-3 py-4 md:px-6"
        role="log"
        aria-label="Isi percakapan"
        aria-live="polite"
        @scroll.passive="onScroll"
      >
        <p
          v-if="!t.messages.length"
          class="mx-auto mt-8 max-w-sm text-center text-base text-teks-lembut"
        >
          Belum ada pesan. Tulis pertanyaan atau kabar untuk HRD di bawah, misalnya soal pengajuan, siswa PKL, atau MOU.
        </p>
        <div class="mx-auto flex max-w-3xl flex-col">
          <section
            v-for="day in days"
            :key="day.key"
            :aria-label="day.label"
            class="flex flex-col"
          >
            <p class="my-3 self-center rounded-sm bg-permukaan-2 px-2.5 py-1 text-xs font-medium text-teks-lembut">
              {{ day.label }}
            </p>
            <div
              v-for="m in day.items"
              :key="m.id"
              class="group flex items-center gap-1"
              :class="[mine(m) ? 'justify-end' : 'justify-start', m.startsRun ? 'mt-3' : 'mt-1']"
            >
              <!-- Muncul saat kursor di atas pesan atau lewat Tab; di layar sentuh selalu terlihat karena tidak ada hover. -->
              <button
                v-if="byMe(m) && !m.deletedAt"
                type="button"
                class="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-teks-lembut transition-colors duration-150 hover:bg-permukaan-2 hover:text-bahaya focus-visible:opacity-100 pointer-fine:size-8 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100"
                :aria-label="`Hapus pesan pukul ${formatClock(m.createdAt)}`"
                title="Hapus pesan"
                @click="askRemove(m)"
              >
                <AppIcon :icon="TrashCan" />
              </button>
              <article
                class="max-w-[85%] rounded-lg px-3 py-2 md:max-w-[70%]"
                :class="[
                  m.deletedAt ? 'border border-garis bg-permukaan-2 text-teks-lembut' : filled(m) ? 'bg-primer text-di-primer' : 'border border-garis bg-permukaan text-teks',
                  m.startsRun ? (mine(m) ? 'rounded-tr-sm' : 'rounded-tl-sm') : '',
                ]"
              >
                <p
                  v-if="m.startsRun && !byMe(m)"
                  class="text-xs font-semibold"
                  :class="filled(m) ? 'text-di-primer' : 'text-tautan'"
                >
                  {{ m.author.name }}<span
                    v-if="!mine(m) && fromHrd(m)"
                    class="font-normal"
                  > · HRD</span>
                </p>
                <ChatAttachment
                  v-if="m.file"
                  :file="m.file"
                  :mine="mine(m)"
                  :class="m.isi ? 'mb-1.5' : ''"
                  @loaded="keepAtBottom"
                />
                <p
                  v-if="m.deletedAt"
                  class="text-base italic"
                >
                  Pesan dihapus
                </p>
                <p
                  v-if="m.isi"
                  class="whitespace-pre-line break-words text-base"
                >
                  {{ m.isi }}
                </p>
                <p
                  class="mt-0.5 flex items-center justify-end gap-1 text-xs tabular-nums"
                  :class="filled(m) ? 'text-di-primer' : 'text-teks-lembut'"
                >
                  <time
                    :datetime="m.createdAt"
                    :title="formatDateTime(m.createdAt)"
                  >{{ formatClock(m.createdAt) }}</time>
                  <span
                    v-if="filled(m)"
                    class="inline-flex"
                    :title="m.read ? 'Terbaca' : 'Terkirim'"
                  >
                    <AppIcon
                      :icon="m.read ? CheckmarkDouble : Checkmark"
                      :label="m.read ? 'Terbaca' : 'Terkirim'"
                    />
                  </span>
                </p>
              </article>
            </div>
          </section>
          <div
            v-if="typers.length"
            data-typing
            class="mt-3 flex flex-col items-start gap-1 self-start rounded-lg rounded-tl-sm border border-garis bg-permukaan px-3 py-2"
          >
            <p class="text-xs font-semibold text-tautan">
              {{ typersLabel }}<span class="sr-only"> sedang mengetik</span>
            </p>
            <span
              class="titik-ketik flex h-5 items-center gap-1 text-teks-lembut"
              aria-hidden="true"
            >
              <span class="size-1.5 rounded-full bg-current" />
              <span class="size-1.5 rounded-full bg-current" />
              <span class="size-1.5 rounded-full bg-current" />
            </span>
          </div>
          <!-- Chat yang dibuka HRD tanpa dibalas (2026-11-13). Instansi juga melihatnya, supaya tahu pesannya sudah dibaca. -->
          <p
            v-if="t.status === 'ditangani' && t.handledAt"
            class="mt-4 self-center rounded-sm bg-permukaan-2 px-2.5 py-1 text-center text-xs text-teks-lembut"
          >
            {{ readNote }}
          </p>
        </div>
      </div>

      <form
        class="border-t border-garis bg-permukaan px-3 py-3 md:px-6"
        novalidate
        @submit.prevent="send"
      >
        <p
          v-if="replyError"
          id="galat-balasan"
          class="mx-auto mb-2 max-w-3xl text-sm text-bahaya"
          role="alert"
        >
          {{ replyError }}
        </p>
        <ul
          v-if="pending.length"
          class="mx-auto mb-2 flex max-w-3xl flex-wrap gap-2"
          aria-label="File yang akan dikirim"
        >
          <li
            v-for="item in pending"
            :key="item.id"
            class="flex min-w-0 max-w-64 items-center gap-2 rounded-md border border-garis bg-permukaan-2 py-1 pl-2 pr-0.5"
          >
            <img
              v-if="item.url"
              :src="item.url"
              alt=""
              class="size-9 shrink-0 rounded-sm object-cover"
            >
            <AppIcon
              v-else
              :icon="DocumentIcon"
              class="shrink-0 text-teks-lembut"
            />
            <span class="min-w-0 truncate text-sm text-teks">{{ item.file.name }}</span>
            <button
              type="button"
              class="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan disabled:opacity-60 lg:size-8"
              :disabled="sending"
              :aria-label="`Hapus ${item.file.name}`"
              @click="discardPending(item.id)"
            >
              <AppIcon :icon="Close" />
            </button>
          </li>
        </ul>
        <!-- Di bawah 360px kolom ketik mendapat barisnya sendiri, karena deretan tombol tidak menyisakan ruang untuk mengetik. -->
        <div class="mx-auto flex max-w-3xl items-end gap-2 max-[359px]:flex-wrap">
          <input
            ref="fileInput"
            type="file"
            multiple
            :accept="CHAT_ACCEPT"
            class="sr-only"
            tabindex="-1"
            aria-hidden="true"
            @change="onPick"
          >
          <input
            ref="cameraInput"
            type="file"
            accept="image/*"
            capture="environment"
            class="sr-only"
            tabindex="-1"
            aria-hidden="true"
            @change="onCameraPick"
          >
          <button
            type="button"
            class="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-garis-kuat bg-permukaan text-tautan transition-colors duration-150 hover:bg-primer-lembut disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="sending"
            aria-label="Lampirkan file"
            title="Lampirkan gambar atau file"
            @click="fileInput.click()"
          >
            <AppIcon :icon="Attachment" />
          </button>
          <button
            type="button"
            class="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-garis-kuat bg-permukaan text-tautan transition-colors duration-150 hover:bg-primer-lembut disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="sending"
            aria-label="Ambil foto"
            title="Ambil foto dengan kamera"
            @click="openCamera"
          >
            <AppIcon :icon="Camera" />
          </button>
          <div class="relative min-w-0 flex-1 max-[359px]:order-first max-[359px]:basis-full">
            <label
              for="kolom-balasan"
              class="sr-only"
            >Tulis pesan</label>
            <textarea
              id="kolom-balasan"
              ref="composer"
              v-model="reply"
              rows="1"
              :placeholder="isStaff ? `Balas ${t.school.name}…` : 'Tulis pesan…'"
              :aria-invalid="replyError ? 'true' : undefined"
              :aria-describedby="replyError ? 'galat-balasan' : undefined"
              class="block max-h-40 min-h-11 w-full resize-none rounded-md border border-garis-kuat bg-permukaan py-2.5 pl-11 pr-3 text-base text-teks transition-colors duration-150 placeholder:truncate aria-invalid:border-bahaya"
              @keydown="onKeydown"
              @paste="onPaste"
            />
            <EmojiPicker
              ref="emojiPicker"
              :disabled="sending"
              @pick="insertEmoji"
            />
          </div>
          <button
            type="submit"
            class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primer text-di-primer transition-colors duration-150 hover:bg-primer-hover disabled:cursor-not-allowed disabled:opacity-60 max-[359px]:ml-auto"
            :disabled="!canSend"
            :aria-busy="sending ? 'true' : undefined"
            :aria-label="sending ? 'Mengirim pesan' : 'Kirim'"
          >
            <!-- Tombolnya sudah bulat, jadi morph hanya mengganti ikon dengan spinner. -->
            <span
              v-if="sending"
              class="tombol-putar"
              aria-hidden="true"
            />
            <AppIcon
              v-else
              :icon="Send"
            />
          </button>
        </div>
      </form>

      <CameraDialog
        v-model:open="cameraOpen"
        @captured="addFiles([$event])"
        @pick-file="fileInput.click()"
      />
      <BaseDialog
        v-model:open="removal.open"
        title="Hapus pesan"
        @closed="onRemovalClosed"
      >
        <div class="flex flex-col gap-3">
          <InlineAlert
            v-if="removal.error"
            tone="bahaya"
          >
            {{ removal.error }}
          </InlineAlert>
          <p class="text-base text-teks-lembut">
            Yakin ingin menghapus pesan ini?
          </p>
        </div>
        <template #footer>
          <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
            <BaseButton
              variant="secondary"
              :disabled="removal.saving"
              @click="removal.open = false"
            >
              Batal
            </BaseButton>
            <BaseButton
              variant="danger"
              :loading="removal.saving"
              loading-text="Menghapus…"
              @click="confirmRemove"
            >
              Hapus pesan
            </BaseButton>
          </div>
        </template>
      </BaseDialog>
    </template>
  </div>
</template>
