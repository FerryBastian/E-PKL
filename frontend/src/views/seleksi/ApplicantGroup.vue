<script setup>
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { listApplicants } from '../../api/applicants';
import BaseButton from '../../components/BaseButton.vue';
import GroupSection from '../../components/GroupSection.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import SelectionBar from '../../components/SelectionBar.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { formatDate, formatDateTime, formatNumber, formatPeriod } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { majorLabel, statusLabel } from '../../lib/status';
import { useToastStore } from '../../stores/toast';
import ApplicantBulkDialog from './ApplicantBulkDialog.vue';

// Satu kelompok di Pendaftaran instansi, isi pelamarnya baru dimuat saat kelompok dibuka. `refreshKey` naik setiap daftar
// induk memuat ulang. `kind`:
// - `kuota`: kepala berisi kursi terisi dan jumlah pelamar yang menunggu keputusan, supaya HRD memutuskan sambil melihat
//   kapasitas;
// - `instansi` (2026-11-17): kepala berisi nama instansi, jumlah pengajuan dan siswanya, dan jumlah per status.
// Keduanya hanya memuat pelamar dari pengajuan instansi; mahasiswa yang mendaftar sendiri ada di Pendaftaran mandiri.
const props = defineProps({
  group: { type: Object, required: true },
  filters: { type: Object, required: true },
  kind: { type: String, default: 'kuota' },
  defaultOpen: { type: Boolean, default: false },
  refreshKey: { type: Number, default: 0 },
});
const bySchool = computed(() => props.kind === 'instansi');
const emit = defineEmits(['changed']);
const toast = useToastStore();
const router = useRouter();
const limit = 20;

const request = computed(() => props.group.request ?? null);
const place = computed(() => (request.value ? [request.value.division.name, request.value.workshop?.name].filter(Boolean).join(', ') : ''));
const placeOf = (a) => [a.application.request.division.name, a.application.request.workshop?.name].filter(Boolean).join(', ');
const full = computed(() => Boolean(request.value) && request.value.terisi >= request.value.jumlah);
const summary = computed(() => ['pengajuan_masuk', 'interview', 'diterima', 'ditolak']
  .filter((s) => props.group.statusCounts[s]).map((s) => `${formatNumber(props.group.statusCounts[s])} ${statusLabel(s).toLowerCase()}`).join(', '));
const waiting = computed(() => (props.group.statusCounts.pengajuan_masuk ?? 0) + (props.group.statusCounts.interview ?? 0));

// Pilihan untuk aksi massal: hanya pelamar yang belum diputuskan.
const selectable = (a) => ['pengajuan_masuk', 'interview'].includes(a.status);
const selected = ref([]);
const selectableRows = computed(() => rows.value.items.filter(selectable));
const chosen = computed(() => rows.value.items.filter((a) => selected.value.includes(a.id)));
const chosenNew = computed(() => chosen.value.filter((a) => a.status === 'pengajuan_masuk'));
const allChecked = computed(() => selectableRows.value.length > 0 && selected.value.length === selectableRows.value.length);
const someChecked = computed(() => selected.value.length > 0 && !allChecked.value);
function toggleAll(checked) {
  selected.value = checked ? selectableRows.value.map((a) => a.id) : [];
}

const open = ref(props.defaultOpen);
const page = ref(1);
const rows = ref({ state: 'idle', items: [], total: 0 });
const pageCount = computed(() => Math.max(1, Math.ceil(rows.value.total / limit)));

async function load({ quiet = false } = {}) {
  if (!quiet || rows.value.state !== 'ready') rows.value = { ...rows.value, state: 'loading' };
  try {
    const scope = bySchool.value
      ? { schoolId: props.group.school.id, requestId: props.filters.requestId }
      : { schoolId: props.filters.schoolId, requestId: request.value.id };
    const { items, meta } = await listApplicants({
      ...scope, source: 'sekolah', status: props.filters.status, majorId: props.filters.majorId, periode: props.filters.periode,
      // Yang masih diproses (Pengajuan Masuk, Interview) di atas, yang sudah diputuskan (Diterima, Ditolak) di bawah.
      search: props.filters.search, page: page.value, limit, sort: 'prioritas',
    });
    // Aksi massal bisa mengosongkan halaman terakhir (mis. tab Pengajuan Masuk); mundur satu halaman.
    if (!items.length && page.value > 1) {
      page.value -= 1;
      return load({ quiet });
    }
    rows.value = { state: 'ready', items, total: meta.total };
  } catch {
    rows.value = { state: 'error', items: [], total: 0 };
  }
  // Pilihan yang barisnya sudah tidak tampil atau sudah diputuskan dilepas.
  const keep = new Set(rows.value.items.filter(selectable).map((a) => a.id));
  selected.value = selected.value.filter((id) => keep.has(id));
}
watch(open, (value) => { if (value && rows.value.state === 'idle') load(); }, { immediate: true });
watch(() => props.refreshKey, () => { if (open.value) load({ quiet: true }); });
function go(next) {
  page.value = next;
  load();
}

const nextInterview = (a) => (a.status === 'interview' && a.interviews[0]?.status === 'dijadwalkan' ? a.interviews[0].scheduledAt : null);

const bulk = ref({ open: false, mode: 'schedule' });
const failures = ref([]);
function openBulk(mode) {
  failures.value = [];
  bulk.value = { open: true, mode };
}
const bulkApplicants = computed(() => (bulk.value.mode === 'schedule' ? chosenNew.value : chosen.value));
function done({ data, message }) {
  if (data.berhasil.length) toast.success(message);
  failures.value = data.gagal;
  selected.value = [];
  emit('changed');
}
</script>

<template>
  <GroupSection v-model:open="open">
    <template #header>
      <span
        v-if="bySchool"
        class="flex min-w-0 flex-col gap-0.5"
      >
        <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="text-base font-semibold text-teks">{{ group.school.name }}</span>
          <span
            v-if="waiting"
            class="rounded-full bg-warn-latar px-2.5 py-0.5 text-sm font-semibold tabular-nums text-warn"
          >{{ formatNumber(waiting) }} perlu diputuskan</span>
        </span>
        <span class="text-sm font-normal tabular-nums text-teks-lembut">
          {{ [group.school.city, `${formatNumber(group.pengajuan)} pengajuan, ${formatNumber(group.total)} siswa`].filter(Boolean).join(' · ') }}
        </span>
        <span
          v-if="summary"
          class="text-sm font-normal tabular-nums text-teks"
        >{{ summary }}</span>
      </span>
      <span
        v-else
        class="grid items-center gap-x-6 gap-y-2 lg:grid-cols-[minmax(0,1fr)_14rem]"
      >
        <span class="flex min-w-0 flex-col gap-0.5">
          <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span class="text-base font-semibold text-teks">{{ place }}</span>
            <StatusChip
              v-if="request.status !== 'dibuka'"
              :value="request.status"
            />
            <span
              v-if="waiting"
              class="rounded-full bg-warn-latar px-2.5 py-0.5 text-sm font-semibold tabular-nums text-warn"
            >{{ formatNumber(waiting) }} perlu diputuskan</span>
          </span>
          <span class="text-sm font-normal tabular-nums text-teks-lembut">
            {{ request.nomor }}, {{ formatPeriod(request.periodeMulai, request.periodeSelesai) }}
          </span>
        </span>
        <span class="flex flex-col gap-1.5">
          <span
            class="text-sm font-normal tabular-nums"
            :class="full && waiting ? 'font-medium text-warn' : 'text-teks'"
          >
            {{ full ? `Kuota penuh, ${request.terisi} dari ${request.jumlah} terisi` : `Terisi ${request.terisi} dari ${request.jumlah} kuota` }}
          </span>
          <SeatMeter
            :jumlah="request.jumlah"
            :sisa="Math.max(0, request.jumlah - request.terisi)"
          />
        </span>
      </span>
    </template>
    <StateMessage
      v-if="rows.state === 'loading' || rows.state === 'idle'"
      kind="loading"
      :message="bySchool ? 'Memuat calon peserta PKL instansi ini…' : 'Memuat calon peserta PKL program ini…'"
    />
    <StateMessage
      v-else-if="rows.state === 'error'"
      kind="error"
      :message="`Calon peserta PKL ${bySchool ? 'instansi' : 'program PKL'} ini tidak dapat dimuat. Periksa koneksi lalu coba lagi.`"
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <template v-else>
      <InlineAlert
        v-if="failures.length"
        tone="warn"
        :title="`${failures.length} calon peserta PKL tidak diproses`"
        class="mx-4 mt-4 md:mx-6"
      >
        <ul class="mt-1 flex flex-col gap-1">
          <li
            v-for="f in failures"
            :key="f.id"
          >
            {{ f.nama ?? `Calon peserta PKL #${f.id}` }}: {{ f.message }}
          </li>
        </ul>
      </InlineAlert>
      <InlineAlert
        v-if="full && waiting"
        tone="warn"
        class="mx-4 mt-4 md:mx-6"
      >
        Kuota program PKL ini sudah penuh. Calon peserta PKL yang belum diputuskan tidak bisa diterima lagi.
      </InlineAlert>

      <ul class="divide-y divide-garis md:hidden">
        <li
          v-for="(a, i) in rows.items"
          :key="a.id"
          class="flex"
        >
          <label
            v-if="selectable(a)"
            class="flex w-12 shrink-0 cursor-pointer justify-center pt-4"
          >
            <input
              v-model="selected"
              type="checkbox"
              :value="a.id"
              class="size-5 rounded-sm accent-tautan"
              :aria-label="`Pilih ${a.nama}`"
            >
          </label>
          <span
            v-else
            class="w-12 shrink-0"
          />
          <RouterLink
            :to="{ name: 'seleksi-detail', params: { id: a.id } }"
            class="relative flex min-w-0 flex-1 flex-col gap-1 py-4 pr-4 pl-8 hover:bg-permukaan-2"
          >
            <span
              class="absolute left-0 top-4 text-sm tabular-nums text-teks-samar"
              aria-hidden="true"
            >{{ (page - 1) * limit + i + 1 }}</span>
            <span class="flex items-center justify-between gap-3">
              <StatusChip :value="a.status" />
              <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(a.application.submittedAt) }}</span>
            </span>
            <span class="font-medium text-tautan">{{ a.nama }}</span>
            <span class="text-sm text-teks-lembut">{{ bySchool ? `${majorLabel(a)}, ${placeOf(a)}` : `${a.application.school.name}, ${majorLabel(a)}` }}</span>
            <span
              v-if="nextInterview(a)"
              class="text-sm tabular-nums text-teks"
            >Interview {{ formatDateTime(nextInterview(a)) }}</span>
          </RouterLink>
        </li>
      </ul>
      <div class="hidden overflow-x-auto md:block">
        <table class="w-full min-w-[48rem] text-left text-sm">
          <thead class="bg-permukaan-2 text-teks-lembut">
            <tr>
              <th
                scope="col"
                class="w-12 px-3 py-2"
              >
                <input
                  v-if="selectableRows.length"
                  type="checkbox"
                  class="size-4 rounded-sm accent-tautan"
                  :checked="allChecked"
                  :indeterminate="someChecked"
                  aria-label="Pilih semua calon peserta PKL yang belum diputuskan di halaman ini"
                  @change="toggleAll($event.target.checked)"
                >
                <span
                  v-else
                  class="sr-only"
                >Pilih</span>
              </th>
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
                Status
              </th>
              <th
                scope="col"
                class="px-3 py-2 font-medium"
              >
                Diajukan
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
                {{ bySchool ? 'Jurusan dan penempatan' : 'Sekolah dan jurusan' }}
              </th>
              <th
                scope="col"
                class="px-3 py-2 font-medium"
              >
                Interview
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-garis">
            <tr
              v-for="(a, i) in rows.items"
              :key="a.id"
              class="cursor-pointer align-top"
              :class="selected.includes(a.id) ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
              @click="openRow($event, () => router.push({ name: 'seleksi-detail', params: { id: a.id } }))"
            >
              <td class="px-3 py-2">
                <input
                  v-if="selectable(a)"
                  v-model="selected"
                  type="checkbox"
                  :value="a.id"
                  class="size-4 rounded-sm accent-tautan"
                  :aria-label="`Pilih ${a.nama}`"
                >
              </td>
              <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                {{ (page - 1) * limit + i + 1 }}
              </td>
              <td class="px-3 py-2">
                <StatusChip :value="a.status" />
              </td>
              <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                {{ formatDate(a.application.submittedAt) }}
              </td>
              <td class="px-3 py-2">
                <RouterLink
                  :to="{ name: 'seleksi-detail', params: { id: a.id } }"
                  class="font-medium text-tautan underline-offset-2 hover:underline"
                >
                  {{ a.nama }}
                </RouterLink>
                <span class="block font-mono text-xs text-teks-lembut whitespace-nowrap">{{ a.noRegistrasiPeserta }}</span>
              </td>
              <td class="px-3 py-2 text-teks">
                {{ bySchool ? majorLabel(a) : a.application.school.name }}
                <span class="block text-teks-lembut">{{ bySchool ? `${placeOf(a)}, ${a.application.noRegistrasi}` : majorLabel(a) }}</span>
              </td>
              <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                {{ nextInterview(a) ? formatDateTime(nextInterview(a)) : '' }}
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
        :noun="bySchool ? 'calon peserta PKL dari instansi ini' : 'calon peserta PKL di program PKL ini'"
        @go="go"
      />
      <SelectionBar
        :count="selected.length"
        noun="calon peserta PKL"
        @clear="selected = []"
      >
        <BaseButton
          compact
          :disabled="!chosenNew.length"
          @click="openBulk('schedule')"
        >
          {{ chosenNew.length ? `Jadwalkan interview ${chosenNew.length}` : 'Jadwalkan interview' }}
        </BaseButton>
        <BaseButton
          compact
          variant="danger"
          @click="openBulk('reject')"
        >
          Tolak {{ selected.length }}
        </BaseButton>
      </SelectionBar>
    </template>


    <ApplicantBulkDialog
      v-model:open="bulk.open"
      :mode="bulk.mode"
      :applicants="bulkApplicants"
      :skipped="bulk.mode === 'schedule' ? chosen.length - chosenNew.length : 0"
      @done="done"
    />
  </GroupSection>
</template>
