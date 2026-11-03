<script setup>
import { computed, ref, watch } from 'vue';
import { listParticipants } from '../../api/participants';
import BaseButton from '../../components/BaseButton.vue';
import GroupSection from '../../components/GroupSection.vue';
import ListPager from '../../components/ListPager.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import StateMessage from '../../components/StateMessage.vue';
import { formatDateLong, formatNumber } from '../../lib/format';
import { daysLeft } from '../../lib/public-quota';
import { statusLabel } from '../../lib/status';
import ParticipantRows from './ParticipantRows.vue';

// Satu angkatan (tanggal masuk yang sama) di Master Data. Kepala menunjukkan kesiapan angkatan sebelum hari pertama:
// berapa yang sudah Siap Mulai, berapa yang dokumennya menunggu verifikasi, dan berapa hari lagi masuk.
const props = defineProps({
  group: { type: Object, required: true },
  filters: { type: Object, required: true },
  defaultOpen: { type: Boolean, default: false },
  refreshKey: { type: Number, default: 0 },
});
const limit = 20;

const ENDED = ['mengundurkan_diri', 'dikembalikan'];
const order = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', ...ENDED];
const counts = computed(() => order.filter((s) => props.group.statusCounts[s])
  .map((s) => ({ status: s, text: `${formatNumber(props.group.statusCounts[s])} ${statusLabel(s)}` })));
const enrolled = computed(() => Object.entries(props.group.statusCounts).filter(([s]) => !ENDED.includes(s)).reduce((sum, [, n]) => sum + n, 0));
const ready = computed(() => enrolled.value - props.group.belumSiap);
const days = computed(() => daysLeft(props.group.tanggalMasuk));
const when = computed(() => {
  if (days.value > 0) return `${days.value} hari lagi`;
  if (days.value === 0) return 'Hari ini';
  return `${-days.value} hari lalu`;
});
// Angkatan yang masuk dalam 7 hari (atau sudah lewat) dan masih punya peserta belum siap perlu ditangani lebih dulu.
const urgent = computed(() => days.value <= 7 && props.group.belumSiap > 0);
const readiness = computed(() => {
  const { belumSiap } = props.group;
  if (days.value < 0) return belumSiap ? `${belumSiap} peserta belum siap, tanggal masuk sudah lewat` : `${enrolled.value} peserta sudah mulai`;
  return belumSiap ? `Siap mulai ${ready.value} dari ${enrolled.value} peserta` : `Semua ${enrolled.value} peserta siap mulai`;
});

const open = ref(props.defaultOpen);
const page = ref(1);
const rows = ref({ state: 'idle', items: [], total: 0 });
const pageCount = computed(() => Math.max(1, Math.ceil(rows.value.total / limit)));
async function load({ quiet = false } = {}) {
  if (!quiet || rows.value.state !== 'ready') rows.value = { ...rows.value, state: 'loading' };
  try {
    const { status, divisionId, schoolId, dokumen, search } = props.filters;
    const { items, meta } = await listParticipants({
      status, divisionId, schoolId, dokumen, search, tanggalMasuk: props.group.tanggalMasuk, page: page.value, limit, sort: 'nama',
    });
    rows.value = { state: 'ready', items, total: meta.total };
  } catch {
    rows.value = { state: 'error', items: [], total: 0 };
  }
}
watch(open, (value) => { if (value && rows.value.state === 'idle') load(); }, { immediate: true });
watch(() => props.refreshKey, () => { if (open.value) load({ quiet: true }); });
function go(next) {
  page.value = next;
  load();
}
</script>

<template>
  <GroupSection v-model:open="open">
    <template #header>
      <span class="grid gap-x-6 gap-y-2 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <span class="flex min-w-0 flex-col gap-1">
          <span class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span class="text-base font-semibold text-teks">Masuk {{ formatDateLong(group.tanggalMasuk) }}</span>
            <span
              class="text-sm tabular-nums"
              :class="urgent ? 'font-medium text-warn' : 'text-teks-lembut'"
            >{{ when }}</span>
          </span>
          <span class="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
            <span
              v-for="c in counts"
              :key="c.status"
              :class="['menunggu_data', 'data_lengkap'].includes(c.status) ? 'text-teks' : 'text-teks-lembut'"
            >{{ c.text }}</span>
          </span>
          <span
            v-if="group.dokumenMenunggu"
            class="text-sm text-teks"
          >
            {{ group.dokumenMenunggu }} peserta punya dokumen menunggu verifikasi
          </span>
        </span>
        <span
          v-if="enrolled"
          class="flex flex-col gap-2 self-start"
        >
          <span
            class="text-sm tabular-nums"
            :class="urgent ? 'font-medium text-warn' : 'text-teks'"
          >
            {{ readiness }}
          </span>
          <SeatMeter
            :jumlah="enrolled"
            :sisa="group.belumSiap"
          />
        </span>
      </span>
    </template>
    <StateMessage
      v-if="rows.state === 'loading' || rows.state === 'idle'"
      kind="loading"
      message="Memuat peserta angkatan ini…"
    />
    <StateMessage
      v-else-if="rows.state === 'error'"
      kind="error"
      message="Peserta angkatan ini tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <template v-else>
      <ParticipantRows
        :items="rows.items"
        :offset="(page - 1) * limit"
        cohort
      />
      <ListPager
        :page="page"
        :page-count="pageCount"
        :total="rows.total"
        noun="peserta di angkatan ini"
        @go="go"
      />
    </template>
  </GroupSection>
</template>
