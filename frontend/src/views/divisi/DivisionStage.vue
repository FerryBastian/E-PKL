<script setup>
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { listParticipants } from '../../api/participants';
import BaseButton from '../../components/BaseButton.vue';
import GroupSection from '../../components/GroupSection.vue';
import ListPager from '../../components/ListPager.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { formatPeriod } from '../../lib/format';
import { daysLeft } from '../../lib/public-quota';
import { openRow } from '../../lib/row-link';

// Satu tahap di Peserta divisi. Kolom keterangan mengikuti keputusan di tahap itu: berapa hari lagi selesai untuk
// nilai akhir dan perpanjangan, berapa hari lagi masuk untuk peserta baru.
const props = defineProps({
  stage: { type: String, required: true },
  count: { type: Number, required: true },
  search: { type: String, default: '' },
  defaultOpen: { type: Boolean, default: false },
  refreshKey: { type: Number, default: 0 },
});
const router = useRouter();
const limit = 20;
// `urgent` hanya menonjolkan jumlah di kepala; API menghitung peserta per tahap, bukan yang belum dinilai.
const STAGES = {
  segera_selesai: { title: 'Selesai dalam 30 hari', hint: 'Isi nilai akhir, atau ajukan perpanjangan sebelum tanggal selesai.', sort: 'tanggalSelesai', urgent: true },
  berjalan: { title: 'Sedang PKL', hint: '', sort: 'tanggalSelesai' },
  akan_masuk: { title: 'Akan masuk', hint: 'Data diri, dokumen, dan pembekalan diurus HRD sebelum hari pertama.', sort: 'tanggalMasuk' },
  selesai: { title: 'Sudah selesai atau berhenti', hint: '', sort: '-tanggalSelesai' },
};
const config = computed(() => STAGES[props.stage]);

const days = (n, past, future, today) => {
  if (n === 0) return today;
  return n > 0 ? future(n) : past(-n);
};
function note(p) {
  if (props.stage === 'akan_masuk') return days(daysLeft(p.tanggalMasuk), (n) => `Masuk ${n} hari lalu`, (n) => `Masuk ${n} hari lagi`, 'Masuk hari ini');
  if (props.stage === 'segera_selesai') return days(daysLeft(p.tanggalSelesai), (n) => `Lewat ${n} hari`, (n) => `Selesai ${n} hari lagi`, 'Selesai hari ini');
  return '';
}

const open = ref(props.defaultOpen);
const page = ref(1);
const rows = ref({ state: 'idle', items: [], total: 0 });
const pageCount = computed(() => Math.max(1, Math.ceil(rows.value.total / limit)));
async function load({ quiet = false } = {}) {
  if (!quiet || rows.value.state !== 'ready') rows.value = { ...rows.value, state: 'loading' };
  try {
    const { items, meta } = await listParticipants({ tahap: props.stage, search: props.search || undefined, page: page.value, limit, sort: config.value.sort });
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
      <span class="flex flex-col gap-0.5">
        <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="text-base font-semibold text-teks">{{ config.title }}</span>
          <span
            v-if="config.urgent"
            class="rounded-full bg-warn-latar px-2.5 py-0.5 text-sm font-semibold tabular-nums text-warn"
          >{{ count }} peserta</span>
          <span
            v-else
            class="text-sm tabular-nums text-teks-lembut"
          >{{ count }} peserta</span>
        </span>
        <span
          v-if="config.hint"
          class="text-sm text-teks-lembut"
        >{{ config.hint }}</span>
      </span>
    </template>
    <StateMessage
      v-if="rows.state === 'loading' || rows.state === 'idle'"
      kind="loading"
      message="Memuat peserta…"
    />
    <StateMessage
      v-else-if="rows.state === 'error'"
      kind="error"
      message="Peserta tahap ini tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <template v-else>
      <ul class="divide-y divide-garis md:hidden">
        <li
          v-for="(p, i) in rows.items"
          :key="p.id"
        >
          <RouterLink
            :to="{ name: 'peserta-divisi-detail', params: { id: p.id } }"
            class="relative flex flex-col gap-1 py-4 pr-4 pl-12 hover:bg-permukaan-2"
          >
            <span
              class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
              aria-hidden="true"
            >{{ (page - 1) * limit + i + 1 }}</span>
            <span class="flex items-center justify-between gap-3">
              <StatusChip :value="p.status" />
              <span class="text-sm tabular-nums text-teks">{{ note(p) }}</span>
            </span>
            <span class="font-medium text-tautan">{{ p.nama }}</span>
            <span class="text-sm text-teks-lembut">{{ [p.school.name, p.major?.name].filter(Boolean).join(', ') }}</span>
            <span class="text-sm tabular-nums text-teks-lembut">{{ p.workshop?.name ?? 'Workshop belum ditentukan' }}, {{ formatPeriod(p.tanggalMasuk, p.tanggalSelesai) }}</span>
          </RouterLink>
        </li>
      </ul>
      <div class="hidden overflow-x-auto md:block">
        <table class="w-full text-left text-sm">
          <thead class="bg-permukaan-2 text-teks-lembut">
            <tr>
              <th
                scope="col"
                class="w-12 px-3 py-2 text-right font-medium"
              >
                No
              </th>
              <th
                scope="col"
                class="px-3 py-2 font-medium"
              >
                Nama
              </th>
              <th
                scope="col"
                class="px-3 py-2 font-medium"
              >
                Sekolah dan jurusan
              </th>
              <th
                scope="col"
                class="px-3 py-2 font-medium"
              >
                Workshop
              </th>
              <th
                scope="col"
                class="px-3 py-2 font-medium"
              >
                Periode
              </th>
              <th
                scope="col"
                class="px-3 py-2 font-medium"
              >
                Status
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-garis">
            <tr
              v-for="(p, i) in rows.items"
              :key="p.id"
              class="cursor-pointer align-top hover:bg-permukaan-2"
              @click="openRow($event, () => router.push({ name: 'peserta-divisi-detail', params: { id: p.id } }))"
            >
              <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                {{ (page - 1) * limit + i + 1 }}
              </td>
              <td class="px-3 py-2">
                <RouterLink
                  :to="{ name: 'peserta-divisi-detail', params: { id: p.id } }"
                  class="font-medium text-tautan underline-offset-2 hover:underline"
                >
                  {{ p.nama }}
                </RouterLink>
                <span class="block font-mono text-xs text-teks-lembut whitespace-nowrap">{{ p.kodePeserta }}</span>
              </td>
              <td class="px-3 py-2 text-teks">
                {{ p.school.name }}
                <span class="block text-teks-lembut">{{ p.major?.name ?? 'Jurusan belum diisi' }}</span>
              </td>
              <td class="px-3 py-2 text-teks">
                {{ p.workshop?.name ?? '' }}
              </td>
              <td class="px-3 py-2 tabular-nums text-teks">
                {{ formatPeriod(p.tanggalMasuk, p.tanggalSelesai) }}
                <span
                  v-if="note(p)"
                  class="block text-teks-lembut"
                >{{ note(p) }}</span>
              </td>
              <td class="px-3 py-2">
                <StatusChip :value="p.status" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <ListPager
        :page="page"
        :page-count="pageCount"
        :per-page="limit"
        :total="rows.total"
        noun="peserta"
        @go="go"
      />
    </template>
  </GroupSection>
</template>
