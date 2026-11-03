<script setup>
import { computed, ref, useId, watch } from 'vue';
import ChevronDown from '@carbon/icons/es/chevron--down/20';
import { listApplicants } from '../../api/applicants';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { formatDate, formatDateTime, formatNumber, formatPeriod } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { useDetailSequenceStore } from '../../stores/detail-sequence';
import { useToastStore } from '../../stores/toast';
import ApplicantBulkDialog from './ApplicantBulkDialog.vue';

// Satu kuota di Master List per kuota: kepala berisi kursi terisi dan jumlah per status supaya HRD memutuskan sambil
// melihat kapasitas; isi pelamarnya baru dimuat saat kelompok dibuka. `refreshKey` naik setiap daftar induk memuat ulang.
const props = defineProps({
  group: { type: Object, required: true },
  filters: { type: Object, required: true },
  defaultOpen: { type: Boolean, default: false },
  refreshKey: { type: Number, default: 0 },
});
const emit = defineEmits(['changed']);
const toast = useToastStore();
const sequence = useDetailSequenceStore();
const panelId = useId();
const limit = 20;

const request = computed(() => props.group.request);
const place = computed(() => [request.value.division.name, request.value.workshop?.name].filter(Boolean).join(', '));
const full = computed(() => request.value.terisi >= request.value.jumlah);
const counts = computed(() => ['pengajuan_masuk', 'interview', 'diterima', 'ditolak']
  .filter((s) => props.group.statusCounts[s])
  .map((s) => ({ status: s, text: `${formatNumber(props.group.statusCounts[s])} ${statusLabel(s)}` })));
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
    const { items, meta } = await listApplicants({
      status: props.filters.status, schoolId: props.filters.schoolId, majorId: props.filters.majorId, periode: props.filters.periode,
      search: props.filters.search, requestId: request.value.id, page: page.value, limit, sort: 'submittedAt',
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
const remember = () => sequence.set(rows.value.items.map((a) => a.id), request.value.nomor);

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
  <section :aria-labelledby="`${panelId}-judul`">
    <h3
      :id="`${panelId}-judul`"
      class="m-0"
    >
      <button
        type="button"
        class="flex w-full items-start gap-3 px-4 py-4 text-left hover:bg-permukaan-2 md:px-6"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-controls="panelId"
        @click="open = !open"
      >
        <AppIcon
          :icon="ChevronDown"
          class="mt-0.5 shrink-0 text-teks-lembut transition-transform duration-150"
          :class="open ? '' : '-rotate-90'"
        />
        <span class="grid min-w-0 flex-1 gap-x-6 gap-y-2 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <span class="flex min-w-0 flex-col gap-1">
            <span class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span class="text-base font-semibold text-teks">{{ place }}</span>
              <span class="font-mono text-sm font-normal tabular-nums text-teks-lembut">{{ request.nomor }}</span>
              <StatusChip
                v-if="request.status !== 'dibuka'"
                :value="request.status"
              />
            </span>
            <span class="text-sm font-normal tabular-nums text-teks-lembut">
              Periode {{ formatPeriod(request.periodeMulai, request.periodeSelesai) }}
            </span>
            <span class="flex flex-wrap gap-x-4 gap-y-1 text-sm font-normal tabular-nums">
              <span
                v-for="c in counts"
                :key="c.status"
                :class="['pengajuan_masuk', 'interview'].includes(c.status) ? 'text-teks' : 'text-teks-lembut'"
              >{{ c.text }}</span>
            </span>
          </span>
          <span class="flex flex-col gap-2 self-start">
            <span
              class="text-sm font-normal tabular-nums"
              :class="full && waiting ? 'font-medium text-warn' : 'text-teks'"
            >
              {{ full ? `Kuota penuh, ${request.terisi} dari ${request.jumlah} kursi` : `Terisi ${request.terisi} dari ${request.jumlah} kursi` }}
            </span>
            <SeatMeter
              :jumlah="request.jumlah"
              :sisa="Math.max(0, request.jumlah - request.terisi)"
            />
          </span>
        </span>
      </button>
    </h3>

    <div
      v-show="open"
      :id="panelId"
      class="border-t border-garis"
    >
      <StateMessage
        v-if="rows.state === 'loading' || rows.state === 'idle'"
        kind="loading"
        message="Memuat pelamar kuota ini…"
      />
      <StateMessage
        v-else-if="rows.state === 'error'"
        kind="error"
        message="Pelamar kuota ini tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
          :title="`${failures.length} pelamar tidak diproses`"
          class="mx-4 mt-4 md:mx-6"
        >
          <ul class="mt-1 flex flex-col gap-1">
            <li
              v-for="f in failures"
              :key="f.id"
            >
              {{ f.nama ?? `Pelamar #${f.id}` }}: {{ f.message }}
            </li>
          </ul>
        </InlineAlert>
        <InlineAlert
          v-if="full && waiting"
          tone="warn"
          class="mx-4 mt-4 md:mx-6"
        >
          Semua kursi sudah terisi. Pelamar yang belum diputuskan tidak bisa diterima lagi di kuota ini.
        </InlineAlert>

        <div
          v-if="selectableRows.length"
          class="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-2 md:px-6"
          :class="selected.length ? 'bg-primer-lembut' : ''"
        >
          <p
            class="text-sm text-teks"
            aria-live="polite"
          >
            {{ selected.length ? `${selected.length} pelamar dipilih` : 'Centang pelamar untuk memproses beberapa sekaligus.' }}
          </p>
          <div
            v-if="selected.length"
            class="flex flex-wrap gap-2"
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
            <BaseButton
              compact
              variant="text"
              @click="selected = []"
            >
              Batal pilih
            </BaseButton>
          </div>
        </div>

        <ul class="divide-y divide-garis border-t border-garis md:hidden">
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
                class="size-5 rounded-sm accent-primer"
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
              @click="remember"
            >
              <span
                class="absolute left-0 top-4 text-sm tabular-nums text-teks-samar"
                aria-hidden="true"
              >{{ (page - 1) * limit + i + 1 }}</span>
              <span class="flex items-center justify-between gap-3">
                <StatusChip :value="a.status" />
                <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(a.application.submittedAt) }}</span>
              </span>
              <span class="font-medium text-primer">{{ a.nama }}</span>
              <span class="text-sm text-teks-lembut">{{ a.application.school.name }}, {{ a.major.name }}</span>
              <span
                v-if="nextInterview(a)"
                class="text-sm tabular-nums text-teks"
              >Interview {{ formatDateTime(nextInterview(a)) }}</span>
            </RouterLink>
          </li>
        </ul>
        <div class="hidden overflow-x-auto border-t border-garis md:block">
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
                    class="size-4 rounded-sm accent-primer"
                    :checked="allChecked"
                    :indeterminate="someChecked"
                    aria-label="Pilih semua pelamar yang belum diputuskan di halaman ini"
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
                  Sekolah dan jurusan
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
                class="align-top"
                :class="selected.includes(a.id) ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
              >
                <td class="px-3 py-2">
                  <input
                    v-if="selectable(a)"
                    v-model="selected"
                    type="checkbox"
                    :value="a.id"
                    class="size-4 rounded-sm accent-primer"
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
                    class="font-medium text-primer underline-offset-2 hover:underline"
                    @click="remember"
                  >
                    {{ a.nama }}
                  </RouterLink>
                  <span class="block font-mono text-xs text-teks-lembut">{{ a.noRegistrasiPeserta }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ a.application.school.name }}
                  <span class="block text-teks-lembut">{{ a.major.name }}</span>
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
          :total="rows.total"
          noun="pelamar di kuota ini"
          @go="go"
        />
      </template>
    </div>

    <ApplicantBulkDialog
      v-model:open="bulk.open"
      :mode="bulk.mode"
      :applicants="bulkApplicants"
      :skipped="bulk.mode === 'schedule' ? chosen.length - chosenNew.length : 0"
      @done="done"
    />
  </section>
</template>
