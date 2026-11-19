<script setup>
import { useFillHeight } from '../../lib/use-fill-height';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Chat from '@carbon/icons/es/chat/20';
import { listThreads } from '../../api/messages';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import ListPager from '../../components/ListPager.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { subscribeChat } from '../../lib/chat-events';
import { messagePreview } from '../../lib/chat-files';
import { dateKey, formatClock, formatDate } from '../../lib/format';
import { today } from '../../lib/today';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import { chipItem } from '../../components/button-classes';

// Tinggi panel mengikuti sisa layar di bawah judul dan pemberitahuan (audit 2026-11-19).
const panel = ref(null);
useFillHeight(panel);

// Pesan instansi untuk HRD dengan tata letak aplikasi chat: satu baris per instansi di kiri dan percakapan terbuka di
// kanan (rute anak di RouterView, bukan modal). Di bawah 1024px hanya satu panel yang tampil.
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const inThread = computed(() => route.name === 'pesan-instansi-detail');
const activeId = computed(() => (inThread.value ? Number(route.params.id) : null));

const { filters, perPage, list, pageCount, load } = useUrlList(
  ({ status, search, page, limit, sort }) => listThreads({ status, search, page, limit, sort }),
  { params: { status: 'status', search: 'cari' }, sort: '-lastMessageAt', limit: 30 },
);
// Daftar ikut diperbarui lewat SSE, termasuk saat belum ada percakapan yang terbuka.
let stopEvents = null;
onMounted(() => { stopEvents = subscribeChat(true, () => load({ quiet: true })); });
onBeforeUnmount(() => stopEvents());

const searchText = ref(filters.value.search);
// Filter selalu kembali ke rute daftar, karena filter di belakang percakapan yang terbuka dibekukan (useUrlList).
function applyFilters(change) {
  const merged = { ...filters.value, page: 1, ...change };
  const query = {};
  if (merged.status) query.status = merged.status;
  if (merged.search) query.cari = merged.search;
  if (merged.page > 1) query.halaman = merged.page;
  router.push({ name: 'pesan-instansi', query });
}
const statusOptions = [
  { value: '', label: 'Semua' },
  { value: 'menunggu_hrd', label: 'Perlu dibalas' },
  { value: 'ditangani', label: 'Ditangani' },
];
const countOf = (value) => (value ? list.value.meta?.statusCounts?.[value] ?? 0 : Object.values(list.value.meta?.statusCounts ?? {}).reduce((a, b) => a + b, 0));

const waiting = (t) => t.status === 'menunggu_hrd';
const initials = (name) => name.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const preview = (t) => {
  const m = t.pesanTerakhir;
  if (!m) return '';
  return `${m.author.id === auth.user?.id ? 'Anda' : m.author.name}: ${messagePreview(m)}`;
};
function when(value) {
  const key = dateKey(value);
  if (key === today()) return formatClock(value);
  if (key === dateKey(Date.now() - 86400000)) return 'Kemarin';
  // Tahun hanya ditulis bila berbeda dari tahun ini.
  return key.slice(0, 4) === today().slice(0, 4) ? formatDate(value).replace(/ \d{4}$/, '') : formatDate(value);
}
</script>

<template>
  <!-- Tinggi layar dikurangi bilah atas (56px) dan jarak atas-bawah main (48px): kedua panel menggulir isinya sendiri. -->
  <!-- Di HP selebar layar, dan menyusut mengikuti keyboard (dvh) serta bilah bawah. -->
  <div
    ref="panel"
    class="grid h-[calc(100dvh-var(--isi-atas,5rem)-1.5rem)] min-h-[28rem] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-lg border border-garis bg-permukaan max-md:-mx-4 max-md:-mb-6 max-md:h-[calc(100dvh-var(--isi-atas,3.5rem)-var(--bilah-bawah))] max-md:min-h-0 max-md:rounded-none max-md:border-0 lg:grid-cols-[24rem_minmax(0,1fr)]"
  >
    <section
      aria-label="Daftar percakapan"
      class="flex min-h-0 min-w-0 flex-col lg:border-r lg:border-garis"
      :class="inThread ? 'max-lg:hidden' : ''"
    >
      <div class="flex flex-col gap-3 border-b border-garis px-4 py-3">
        <form
          role="search"
          @submit.prevent="applyFilters({ search: searchText.trim() })"
        >
          <label
            for="cari-percakapan"
            class="sr-only"
          >Cari instansi</label>
          <TextInput
            id="cari-percakapan"
            v-model="searchText"
            type="search"
            placeholder="Cari instansi"
          />
        </form>
        <div
          role="group"
          aria-label="Tampilkan percakapan"
          class="flex flex-wrap gap-2"
        >
          <button
            v-for="o in statusOptions"
            :key="o.value"
            type="button"
            :class="chipItem(filters.status === o.value)"
            :aria-pressed="filters.status === o.value"
            @click="applyFilters({ status: o.value })"
          >
            {{ o.label }}
            <span
              v-if="list.meta"
              class="tabular-nums"
            >{{ countOf(o.value) }}</span>
          </button>
        </div>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <StateMessage
          v-if="list.state === 'loading' && !list.items.length"
          kind="loading"
          message="Memuat percakapan…"
        />
        <StateMessage
          v-else-if="list.state === 'error'"
          kind="error"
          message="Daftar percakapan tidak dapat dimuat. Periksa koneksi lalu coba lagi."
        >
          <BaseButton
            variant="secondary"
            @click="load"
          >
            Coba lagi
          </BaseButton>
        </StateMessage>
        <p
          v-else-if="!list.items.length"
          class="px-4 py-8 text-center text-base text-teks-lembut"
        >
          {{ filters.status || filters.search ? 'Tidak ada percakapan yang cocok.' : 'Belum ada pesan dari instansi.' }}
        </p>
        <ul v-else>
          <li
            v-for="t in list.items"
            :key="t.id"
          >
            <RouterLink
              :to="{ name: 'pesan-instansi-detail', params: { id: t.id } }"
              class="flex gap-3 border-b border-garis px-4 py-3 transition-colors duration-150"
              :class="activeId === t.id ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
              :aria-current="activeId === t.id ? 'true' : undefined"
            >
              <span
                class="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-permukaan-2 text-sm font-semibold text-tautan"
                aria-hidden="true"
              >{{ initials(t.school.name) }}</span>
              <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                <span class="flex items-baseline gap-2">
                  <span
                    class="min-w-0 flex-1 truncate text-base text-teks"
                    :class="waiting(t) ? 'font-semibold' : 'font-medium'"
                  >{{ t.school.name }}</span>
                  <span
                    class="shrink-0 text-xs tabular-nums"
                    :class="waiting(t) ? 'font-semibold text-tautan' : 'text-teks-lembut'"
                  >{{ when(t.lastMessageAt) }}</span>
                </span>
                <span class="flex items-center gap-2">
                  <span
                    class="min-w-0 flex-1 truncate text-sm"
                    :class="waiting(t) ? 'text-teks' : 'text-teks-lembut'"
                  >{{ preview(t) }}</span>
                  <span
                    v-if="waiting(t)"
                    class="size-2.5 shrink-0 rounded-full bg-tautan"
                    aria-hidden="true"
                  />
                </span>
                <span
                  v-if="waiting(t)"
                  class="sr-only"
                >Perlu dibalas</span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <ListPager
          v-if="pageCount > 1"
          :page="filters.page"
          :page-count="pageCount"
          :per-page="perPage"
          :total="list.total"
          noun="percakapan"
          @go="applyFilters({ page: $event })"
        />
      </div>
    </section>

    <section
      aria-label="Percakapan terbuka"
      class="min-h-0 min-w-0 bg-dasar"
      :class="inThread ? '' : 'max-lg:hidden'"
    >
      <RouterView v-slot="{ Component }">
        <component
          :is="Component"
          v-if="Component"
          @changed="load({ quiet: true })"
        />
        <div
          v-else
          class="flex h-full flex-col items-center justify-center gap-3 px-6 text-center"
        >
          <span
            class="inline-flex size-12 items-center justify-center rounded-full bg-permukaan-2 text-tautan"
            aria-hidden="true"
          ><AppIcon :icon="Chat" /></span>
          <p class="max-w-sm text-base text-teks-lembut">
            Pilih instansi untuk membaca dan membalas pesannya.
          </p>
        </div>
      </RouterView>
    </section>
  </div>
</template>
