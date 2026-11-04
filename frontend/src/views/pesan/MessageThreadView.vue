<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import Checkmark from '@carbon/icons/es/checkmark/16';
import CheckmarkDouble from '@carbon/icons/es/checkmark--double/16';
import Send from '@carbon/icons/es/send/20';
import { getMyChat, getThread, markThreadHandled, replyThread, sendMyMessage } from '../../api/messages';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import StateMessage from '../../components/StateMessage.vue';
import { subscribeChat } from '../../lib/chat-events';
import { dateKey, formatClock, formatDateLong, formatDateTime } from '../../lib/format';
import { today } from '../../lib/today';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Panel chat instansi dengan HRD, dipakai kedua sisi. Instansi membuka percakapan instansinya sendiri (Chat HRD); HRD
// membuka percakapan instansi yang dipilih di Pesan instansi (rute anak). Pesan pihak akun ini di kanan berlatar primer,
// pihak lain di kiri; nama penulis ditulis di awal rangkaian, karena satu pihak bisa terdiri dari beberapa akun. Pesan
// baru dan centang datang lewat SSE (lib/chat-events) selama tab terlihat, dan membuka chat menandai pesan terbaca untuk
// pihak akun ini. Tab di latar belakang tidak mengambil data, supaya tidak dihitung membaca.
// Pesan sendiri bercentang satu saat terkirim dan dua saat sudah dibaca pihak lain.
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

const fetchChat = () => (isStaff ? getThread(route.params.id) : getMyChat());
const partnerReadAt = (data) => (isStaff ? data.instansiReadAt : data.hrdReadAt);
const nearBottom = () => !scroller.value || scroller.value.scrollHeight - scroller.value.scrollTop - scroller.value.clientHeight < 80;
async function toBottom() {
  await nextTick();
  if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight;
}
// Beberapa event bisa berurutan rapat, jadi hanya respons dari permintaan terakhir yang dipakai.
let latest = 0;
async function load({ quiet = false } = {}) {
  const stick = !quiet || nearBottom();
  const before = page.value.data;
  const ticket = ++latest;
  try {
    const data = await fetchChat();
    if (ticket !== latest) return;
    const changed = !before || data.messages.length !== before.messages.length || data.status !== before.status || partnerReadAt(data) !== partnerReadAt(before);
    if (quiet && !changed) return;
    page.value = { state: 'ready', data };
    if (stick) toBottom();
  } catch (error) {
    if (!quiet && ticket === latest) page.value = { state: error.status === 404 ? 'missing' : 'error', data: null, message: error.message };
  }
}
watch(() => route.params.id, () => {
  page.value = { state: 'loading', data: null };
  reply.value = '';
  replyError.value = '';
  load();
}, { immediate: true });

let stale = false;
function refresh() {
  stale = document.visibilityState !== 'visible' || sending.value || !page.value.data;
  if (!stale) load({ quiet: true });
}
const onVisibility = () => { if (document.visibilityState === 'visible') refresh(); };
let stopEvents = null;
onMounted(() => {
  stopEvents = subscribeChat(isStaff, (threadId) => {
    if (!isStaff || threadId === undefined || threadId === Number(route.params.id)) refresh();
  });
  document.addEventListener('visibilitychange', onVisibility);
});
onBeforeUnmount(() => {
  stopEvents();
  document.removeEventListener('visibilitychange', onVisibility);
});

const t = computed(() => page.value.data);
const fromHrd = (m) => m.author.role !== 'pemohon';
const mine = (m) => fromHrd(m) === isStaff;
const byMe = (m) => m.author.id === auth.user?.id;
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

async function send() {
  const isi = reply.value.trim();
  if (!isi || sending.value) return;
  sending.value = true;
  replyError.value = '';
  try {
    page.value = { state: 'ready', data: await (isStaff ? replyThread(t.value.id, isi) : sendMyMessage(isi)) };
    reply.value = '';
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

const marking = ref(false);
async function markHandled() {
  marking.value = true;
  replyError.value = '';
  try {
    page.value = { state: 'ready', data: await markThreadHandled(t.value.id) };
    emit('changed');
    toast.success('Ditandai ditangani. Percakapan keluar dari antrean.');
  } catch (error) {
    replyError.value = error.message;
  } finally {
    marking.value = false;
  }
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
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
              ? 'Semua akun instansi ini melihat chat yang sama dan menerima balasan lewat email.'
              : `Semua akun ${t.school.name} melihat chat ini. Balasan HRD juga dikirim ke email.` }}
          </p>
        </div>
        <BaseButton
          v-if="isStaff && t.status === 'menunggu_hrd'"
          variant="secondary"
          compact
          :loading="marking"
          loading-text="Menandai…"
          @click="markHandled"
        >
          Tandai ditangani
        </BaseButton>
      </header>

      <div
        ref="scroller"
        class="min-h-0 flex-1 overflow-y-auto px-3 py-4 md:px-6"
        role="log"
        aria-label="Isi percakapan"
        aria-live="polite"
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
              class="flex"
              :class="[mine(m) ? 'justify-end' : 'justify-start', m.startsRun ? 'mt-3' : 'mt-1']"
            >
              <article
                class="max-w-[85%] rounded-lg px-3 py-2 md:max-w-[70%]"
                :class="mine(m)
                  ? ['bg-primer text-di-primer', m.startsRun ? 'rounded-tr-sm' : '']
                  : ['border border-garis bg-permukaan text-teks', m.startsRun ? 'rounded-tl-sm' : '']"
              >
                <p
                  v-if="m.startsRun && !byMe(m)"
                  class="text-xs font-semibold"
                  :class="mine(m) ? 'text-di-primer' : 'text-tautan'"
                >
                  {{ m.author.name }}<span
                    v-if="!mine(m) && fromHrd(m)"
                    class="font-normal"
                  > · HRD</span>
                </p>
                <p class="whitespace-pre-line break-words text-base">
                  {{ m.isi }}
                </p>
                <p
                  class="mt-0.5 flex items-center justify-end gap-1 text-xs tabular-nums"
                  :class="mine(m) ? 'text-di-primer' : 'text-teks-lembut'"
                >
                  <time
                    :datetime="m.createdAt"
                    :title="formatDateTime(m.createdAt)"
                  >{{ formatClock(m.createdAt) }}</time>
                  <span
                    v-if="mine(m)"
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
          <p
            v-if="isStaff && t.handledAt"
            class="mt-4 self-center rounded-sm bg-permukaan-2 px-2.5 py-1 text-center text-xs text-teks-lembut"
          >
            Ditandai ditangani oleh {{ t.handler?.name ?? 'HRD' }}, {{ formatDateTime(t.handledAt) }}.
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
        <div class="mx-auto flex max-w-3xl items-end gap-2">
          <label
            for="kolom-balasan"
            class="sr-only"
          >Tulis pesan</label>
          <textarea
            id="kolom-balasan"
            ref="composer"
            v-model="reply"
            rows="1"
            :placeholder="isStaff ? `Balas ${t.school.name}…` : 'Tulis pesan untuk HRD…'"
            :aria-invalid="replyError ? 'true' : undefined"
            :aria-describedby="replyError ? 'galat-balasan' : undefined"
            class="max-h-40 min-h-11 w-full resize-none rounded-md border border-garis-kuat bg-permukaan px-3 py-2.5 text-base text-teks transition-colors duration-150 aria-invalid:border-bahaya"
            @keydown="onKeydown"
          />
          <button
            type="submit"
            class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primer text-di-primer transition-colors duration-150 hover:bg-primer-hover disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="sending || !reply.trim()"
            aria-label="Kirim"
          >
            <AppIcon :icon="Send" />
          </button>
        </div>
      </form>
    </template>
  </div>
</template>
