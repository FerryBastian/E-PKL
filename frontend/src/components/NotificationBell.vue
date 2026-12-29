<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { useRouter } from 'vue-router';
import Notification from '@carbon/icons/es/notification/20';
import NotificationOff from '@carbon/icons/es/notification--off/20';
import { getInboxUnread, listInbox, markAllInboxRead, markInboxRead } from '../api/notifications';
import { formatAgo, formatDateTime } from '../lib/format';
import { usePolling } from '../lib/use-polling';
import { useAuthStore } from '../stores/auth';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';
import CompanyTag from './CompanyTag.vue';
import { useToastStore } from '../stores/toast';

// Lonceng notifikasi di bilah atas (permintaan pengguna 2026-11-19): pemberitahuan antarpihak di aplikasi, pengganti email
// dan WhatsApp untuk staf dan akun instansi. Jumlah belum dibaca diperiksa tiap menit, saat tab kembali dibuka, dan saat
// pindah halaman; daftarnya baru diambil ketika panel dibuka. Polling, bukan SSE: Divisi tidak punya stream, dan stream
// kedua per tab cepat menghabiskan batas enam koneksi browser bila banyak tab terbuka.
const auth = useAuthStore();
const router = useRouter();
const toast = useToastStore();
const panelId = useId();
const root = ref(null);
const trigger = ref(null);
const open = ref(false);
const unread = ref(0);
const items = ref([]);
const hasMore = ref(false);
const state = ref('idle');
const loadingMore = ref(false);
const readingAll = ref(false);
const now = ref(new Date());

// Akun instansi berhubungan dengan kedua perusahaan, dan admin bisa berpindah perusahaan, jadi asal notifikasinya ditulis.
const showCompany = computed(() => !['hrd', 'divisi'].includes(auth.user?.role));
const badge = computed(() => (unread.value > 99 ? '99+' : String(unread.value)));
const triggerLabel = computed(() => (unread.value ? `Notifikasi, ${unread.value} belum dibaca` : 'Notifikasi'));

async function refreshCount() {
  try {
    unread.value = (await getInboxUnread()).belumDibaca;
  } catch {
    // Angka tetap pada nilai terakhir; pemeriksaan berikutnya mencoba lagi.
  }
}

async function load() {
  state.value = 'loading';
  try {
    const data = await listInbox();
    items.value = data.items;
    hasMore.value = data.adaLagi;
    unread.value = data.belumDibaca;
    now.value = new Date();
    state.value = 'ready';
  } catch {
    state.value = 'error';
  }
}

async function loadMore() {
  loadingMore.value = true;
  try {
    const data = await listInbox(items.value.at(-1).id);
    items.value = [...items.value, ...data.items];
    hasMore.value = data.adaLagi;
  } catch {
    // Tombol tetap ada untuk dicoba lagi.
  } finally {
    loadingMore.value = false;
  }
}

function close({ focusTrigger = false } = {}) {
  open.value = false;
  if (focusTrigger) trigger.value?.focus();
}

function toggle() {
  open.value = !open.value;
  if (open.value) load();
}

async function select(item) {
  close();
  if (!item.readAt) {
    item.readAt = new Date().toISOString();
    unread.value = Math.max(0, unread.value - 1);
    markInboxRead(item.id).then((data) => { unread.value = data.belumDibaca; }).catch(() => {});
  }
  router.push(item.tautan);
}

async function readAll() {
  readingAll.value = true;
  try {
    const { belumDibaca } = await markAllInboxRead();
    const stamp = new Date().toISOString();
    for (const item of items.value) item.readAt ??= stamp;
    unread.value = belumDibaca;
    toast.success('Semua notifikasi ditandai dibaca.');
  } catch {
    await load();
  } finally {
    readingAll.value = false;
  }
}

const onDocumentClick = (event) => {
  if (open.value && root.value && !root.value.contains(event.target)) close();
};
const onKeydown = (event) => {
  if (open.value && event.key === 'Escape') close({ focusTrigger: true });
};
usePolling(refreshCount);
onMounted(() => {
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick);
  document.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <div
    ref="root"
    class="relative"
  >
    <button
      ref="trigger"
      type="button"
      class="relative inline-flex size-11 shrink-0 items-center justify-center rounded-md text-teks hover:bg-permukaan-2"
      :class="{ 'bg-permukaan-2': open }"
      :aria-label="triggerLabel"
      :title="triggerLabel"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="panelId"
      @click="toggle"
    >
      <AppIcon :icon="Notification" />
      <span
        v-if="unread"
        aria-hidden="true"
        class="absolute right-0.5 top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primer px-1 text-xs font-semibold tabular-nums text-di-primer"
      >{{ badge }}</span>
    </button>

    <!-- Di bawah 640px panel selebar layar tepat di bawah bilah atas; mulai 640px menggantung di bawah tombol. -->
    <div
      v-show="open"
      :id="panelId"
      role="region"
      aria-label="Notifikasi"
      class="fixed inset-x-2 top-15 z-40 flex max-h-[calc(100dvh-4.5rem)] flex-col rounded-lg border border-garis bg-permukaan shadow-md sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1 sm:max-h-[min(36rem,calc(100dvh-5rem))] sm:w-96"
    >
      <div class="flex min-h-12 items-center justify-between gap-3 border-b border-garis py-1 pl-4 pr-2">
        <h2 class="text-sm font-semibold text-teks">
          Notifikasi
        </h2>
        <BaseButton
          v-if="(unread || readingAll) && state === 'ready'"
          variant="text"
          compact
          :loading="readingAll"
          loading-text="Menyimpan…"
          @click="readAll"
        >
          Tandai semua dibaca
        </BaseButton>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <p
          v-if="state === 'loading'"
          role="status"
          class="px-4 py-8 text-center text-sm text-teks-lembut"
        >
          Memuat notifikasi…
        </p>
        <div
          v-else-if="state === 'error'"
          role="alert"
          class="flex flex-col items-center gap-3 px-4 py-8 text-center text-sm"
        >
          <p class="text-bahaya">
            Notifikasi gagal dimuat. Periksa koneksi, lalu coba lagi.
          </p>
          <button
            type="button"
            class="h-11 rounded-md border border-garis-kuat px-4 font-medium text-teks hover:bg-permukaan-2"
            @click="load"
          >
            Coba lagi
          </button>
        </div>
        <div
          v-else-if="state === 'ready' && !items.length"
          class="flex flex-col items-center gap-2 px-4 py-10 text-center"
        >
          <AppIcon
            :icon="NotificationOff"
            class="text-teks-samar"
          />
          <p class="text-sm text-teks-lembut">
            Belum ada notifikasi.
          </p>
          <p class="max-w-64 text-xs text-teks-samar">
            Kabar tentang pengajuan, persetujuan, dan pengingat yang menyangkut akun Anda akan muncul di sini.
          </p>
        </div>
        <ul
          v-else-if="state === 'ready'"
          class="divide-y divide-garis"
        >
          <li
            v-for="item in items"
            :key="item.id"
          >
            <button
              type="button"
              class="flex w-full gap-3 px-4 py-3 text-left hover:bg-permukaan-2"
              :class="{ 'bg-primer-lembut/60': !item.readAt }"
              @click="select(item)"
            >
              <!-- Titik hanya penanda tambahan; status belum dibaca juga dibacakan dan judulnya tebal. -->
              <span
                class="mt-1.5 size-2 shrink-0 rounded-full"
                :class="item.readAt ? 'bg-transparent' : 'bg-primer'"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1">
                <span class="flex items-start gap-2">
                  <span
                    class="min-w-0 flex-1 text-sm wrap-anywhere text-teks"
                    :class="item.readAt ? 'font-normal' : 'font-semibold'"
                  >
                    <span
                      v-if="!item.readAt"
                      class="sr-only"
                    >Belum dibaca: </span>{{ item.judul }}
                  </span>
                  <CompanyTag
                    v-if="showCompany && item.perusahaan"
                    :company="item.perusahaan"
                  />
                </span>
                <span class="mt-0.5 line-clamp-2 text-sm wrap-anywhere text-teks-lembut">{{ item.isi }}</span>
                <time
                  class="mt-1 block text-xs text-teks-samar"
                  :datetime="item.createdAt"
                  :title="formatDateTime(item.createdAt)"
                >{{ formatAgo(item.createdAt, now) }}</time>
              </span>
            </button>
          </li>
        </ul>
      </div>

      <div
        v-if="state === 'ready' && hasMore"
        class="border-t border-garis p-2"
      >
        <BaseButton
          variant="text"
          block
          :loading="loadingMore"
          loading-text="Memuat…"
          @click="loadMore"
        >
          Muat notifikasi lebih lama
        </BaseButton>
      </div>
    </div>
  </div>
</template>
