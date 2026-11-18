<script setup>
import { computed, ref, watch } from 'vue';
import { listRequests } from '../../api/requests';
import BaseButton from '../../components/BaseButton.vue';
import GroupSection from '../../components/GroupSection.vue';
import ListPager from '../../components/ListPager.vue';
import StateMessage from '../../components/StateMessage.vue';
import { formatNumber } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import RequestRows from './RequestRows.vue';

// Satu divisi di Kebutuhan PKL per divisi (HRD/admin, permintaan pengguna 2026-11-16). Kepala menyebut pengajuan yang
// menunggu review HRD, jumlah kuota, dan jumlah per status; kuotanya baru dimuat saat kelompok dibuka, dengan
// urutan prioritas yang sama seperti daftar biasa. `refreshKey` naik setiap daftar induk memuat ulang.
// Satu divisi bisa punya beberapa workshop (permintaan pengguna 2026-11-16): kepala menyebut setiap workshop dan jumlah
// kuotanya, dan isi kelompok dipecah per workshop dengan urutan dari server (nama, "Semua workshop" di akhir).
const props = defineProps({
  group: { type: Object, required: true },
  filters: { type: Object, required: true },
  defaultOpen: { type: Boolean, default: false },
  refreshKey: { type: Number, default: 0 },
  selectedId: { type: Number, default: null },
});
const emit = defineEmits(['select', 'sync']);
const limit = 20;

const order = ['diajukan', 'dibuka', 'disetujui', 'perlu_revisi', 'draft', 'terpenuhi', 'ditolak'];
const countText = (statusCounts, skip) => order.filter((s) => s !== skip && statusCounts[s])
  .map((s) => `${formatNumber(statusCounts[s])} ${statusLabel(s)}`).join(', ');
// Diajukan sudah disebut di "N menunggu review", jadi tidak diulang di kepala divisi.
const counts = computed(() => countText(props.group.statusCounts, 'diajukan'));
const waiting = computed(() => props.group.statusCounts.diajukan ?? 0);
const workshopName = (w) => w?.name ?? 'Semua workshop';
const workshops = computed(() => props.group.workshops ?? []);

const open = ref(props.defaultOpen);
const page = ref(1);
const rows = ref({ state: 'idle', items: [], total: 0 });
const pageCount = computed(() => Math.max(1, Math.ceil(rows.value.total / limit)));

async function load({ quiet = false } = {}) {
  if (!quiet || rows.value.state !== 'ready') rows.value = { ...rows.value, state: 'loading' };
  try {
    const { items, meta } = await listRequests({
      status: props.filters.status, search: props.filters.search, divisionId: props.group.division.id, page: page.value, limit, sort: 'prioritas',
    });
    if (!items.length && page.value > 1) {
      page.value -= 1;
      return load({ quiet });
    }
    rows.value = { state: 'ready', items, total: meta.total };
  } catch {
    rows.value = { state: 'error', items: [], total: 0 };
  }
}
watch(open, (value) => { if (value && rows.value.state === 'idle') load(); }, { immediate: true });
watch(() => props.refreshKey, () => { if (open.value) load({ quiet: true }); });
// Kuota di halaman ini dibagi per workshop. Workshop yang belum ada di kepala (data berubah sejak kepala dimuat) ditaruh
// di akhir tanpa hitungan.
const sections = computed(() => {
  const byKey = new Map();
  for (const r of rows.value.items) {
    const key = r.workshop?.id ?? 0;
    if (!byKey.has(key)) byKey.set(key, { workshop: r.workshop, items: [] });
    byKey.get(key).items.push(r);
  }
  const known = workshops.value.filter((w) => byKey.has(w.workshop?.id ?? 0));
  const extra = [...byKey.keys()].filter((key) => !workshops.value.some((w) => (w.workshop?.id ?? 0) === key));
  return [
    ...known.map((w) => ({ ...byKey.get(w.workshop?.id ?? 0), total: w.total, summary: countText(w.statusCounts) })),
    ...extra.map((key) => ({ ...byKey.get(key), total: null, summary: '' })),
  ].map((s) => ({ key: s.workshop?.id ?? 0, title: workshopName(s.workshop), total: s.total, summary: s.summary, items: s.items }));
});
function go(next) {
  page.value = next;
  load();
}
</script>

<template>
  <GroupSection v-model:open="open">
    <template #header>
      <span class="flex flex-col gap-0.5">
        <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            class="text-base font-semibold text-teks"
            data-divisi
          >{{ group.division.name }}</span>
          <span
            v-if="waiting"
            class="rounded-full bg-warn-latar px-2.5 py-0.5 text-sm font-semibold tabular-nums text-warn"
          >{{ formatNumber(waiting) }} menunggu review</span>
        </span>
        <span class="flex flex-wrap gap-x-3 text-sm tabular-nums text-teks-lembut">
          <span class="font-medium text-teks">{{ formatNumber(group.total) }} kebutuhan<template v-if="workshops.length > 1"> di {{ formatNumber(workshops.length) }} workshop</template></span>
          <span v-if="counts">{{ counts }}</span>
        </span>
        <!-- Hanya saat tertutup: saat dibuka, workshop sudah tampil di kolom pertama tabelnya. -->
        <span
          v-if="workshops.length && !open"
          class="flex flex-wrap gap-x-4 gap-y-0.5 text-sm tabular-nums text-teks-lembut"
          data-workshop-ringkas
        >
          <span
            v-for="(w, i) in workshops"
            :key="w.workshop?.id ?? 0"
          >{{ workshopName(w.workshop) }} <span class="font-medium text-teks">{{ formatNumber(w.total) }}</span><span
            v-if="i < workshops.length - 1"
            class="sr-only"
          >, </span></span>
        </span>
      </span>
    </template>
    <StateMessage
      v-if="rows.state === 'loading' || rows.state === 'idle'"
      kind="loading"
      message="Memuat kebutuhan divisi ini…"
    />
    <StateMessage
      v-else-if="rows.state === 'error'"
      kind="error"
      message="Kebutuhan divisi ini tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <template v-else>
      <RequestRows
        :sections="sections"
        :offset="(page - 1) * limit"
        :show-division="false"
        :selected-id="selectedId"
        @select="emit('select', $event)"
        @sync="emit('sync', $event)"
      />
      <ListPager
        :page="page"
        :page-count="pageCount"
        :per-page="limit"
        :total="rows.total"
        noun="kebutuhan di divisi ini"
        @go="go"
      />
    </template>
  </GroupSection>
</template>
