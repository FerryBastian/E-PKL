<script setup>
import { computed, ref, watch } from 'vue';
import { bulkVerifyEvaluations, listEvaluations } from '../../api/evaluations';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import GroupSection from '../../components/GroupSection.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import StateMessage from '../../components/StateMessage.vue';
import { formatNumber } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { today } from '../../lib/today';
import { useToastStore } from '../../stores/toast';
import EvaluationRows from './EvaluationRows.vue';

// Satu divisi di Penilaian per divisi (HRD/admin). Kepala menunjukkan pekerjaan HRD (nilai menunggu verifikasi) dan
// tunggakan Divisi (nilai belum diisi padahal PKL sudah selesai). Nilai yang siap bisa diverifikasi beberapa sekaligus;
// nilai akhirnya tetap tampil di tiap baris supaya HRD memeriksanya sebelum mencentang.
const props = defineProps({
  group: { type: Object, required: true },
  filters: { type: Object, required: true },
  defaultOpen: { type: Boolean, default: false },
  refreshKey: { type: Number, default: 0 },
});
const emit = defineEmits(['changed']);
const toast = useToastStore();
const limit = 20;

const order = ['menunggu_verifikasi', 'belum_dinilai', 'perlu_perbaikan', 'siap_diunduh'];
const counts = computed(() => order.filter((s) => props.group.statusCounts[s])
  .map((s) => ({ status: s, text: `${formatNumber(props.group.statusCounts[s])} ${statusLabel(s)}` })));
const all = computed(() => Object.values(props.group.statusCounts).reduce((sum, n) => sum + n, 0));
const issued = computed(() => props.group.statusCounts.siap_diunduh ?? 0);

const open = ref(props.defaultOpen);
const page = ref(1);
const rows = ref({ state: 'idle', items: [], total: 0 });
const pageCount = computed(() => Math.max(1, Math.ceil(rows.value.total / limit)));
// Sertifikat baru terbit setelah PKL selesai, jadi hanya nilai yang menunggu verifikasi dan pesertanya sudah selesai.
const ready = (p) => p.statusPenilaian === 'menunggu_verifikasi' && p.tanggalSelesai <= today();
const selected = ref([]);

async function load({ quiet = false } = {}) {
  if (!quiet || rows.value.state !== 'ready') rows.value = { ...rows.value, state: 'loading' };
  try {
    const { items, meta } = await listEvaluations({
      status: props.filters.status, search: props.filters.search, divisionId: props.group.division.id, page: page.value, limit, sort: 'tanggalSelesai',
    });
    if (!items.length && page.value > 1) {
      page.value -= 1;
      return load({ quiet });
    }
    rows.value = { state: 'ready', items, total: meta.total };
  } catch {
    rows.value = { state: 'error', items: [], total: 0 };
  }
  const keep = new Set(rows.value.items.filter(ready).map((p) => p.id));
  selected.value = selected.value.filter((id) => keep.has(id));
}
watch(open, (value) => { if (value && rows.value.state === 'idle') load(); }, { immediate: true });
watch(() => props.refreshKey, () => { if (open.value) load({ quiet: true }); });
function go(next) {
  page.value = next;
  load();
}

const chosen = computed(() => rows.value.items.filter((p) => selected.value.includes(p.id)));
const confirm = ref({ open: false, saving: false, error: '' });
const failures = ref([]);
function openConfirm() {
  failures.value = [];
  confirm.value = { open: true, saving: false, error: '' };
}
async function verify() {
  confirm.value.saving = true;
  confirm.value.error = '';
  try {
    const { data, message } = await bulkVerifyEvaluations(chosen.value.map((p) => p.id));
    if (data.berhasil.length) toast.success(message);
    failures.value = data.gagal;
    selected.value = [];
    confirm.value.open = false;
    emit('changed');
  } catch (error) {
    confirm.value.error = error.message;
  } finally {
    confirm.value.saving = false;
  }
}
</script>

<template>
  <GroupSection v-model:open="open">
    <template #header>
      <span class="grid gap-x-6 gap-y-2 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <span class="flex min-w-0 flex-col gap-1">
          <span class="text-base font-semibold text-teks">{{ group.division.name }}</span>
          <span class="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
            <span
              v-for="c in counts"
              :key="c.status"
              :class="c.status === 'menunggu_verifikasi' ? 'font-medium text-teks' : 'text-teks-lembut'"
            >{{ c.text }}</span>
          </span>
          <span
            v-if="group.terlambat"
            class="text-sm font-medium text-warn"
          >
            {{ group.terlambat }} peserta sudah selesai PKL tetapi belum dinilai Divisi
          </span>
        </span>
        <span class="flex flex-col gap-2 self-start">
          <span class="text-sm tabular-nums text-teks">Sertifikat terbit {{ issued }} dari {{ all }}</span>
          <SeatMeter
            :jumlah="all"
            :sisa="all - issued"
          />
        </span>
      </span>
    </template>
    <StateMessage
      v-if="rows.state === 'loading' || rows.state === 'idle'"
      kind="loading"
      message="Memuat penilaian divisi ini…"
    />
    <StateMessage
      v-else-if="rows.state === 'error'"
      kind="error"
      message="Penilaian divisi ini tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
        :title="`${failures.length} nilai tidak diverifikasi`"
        class="mx-4 mt-4 md:mx-6"
      >
        <ul class="mt-1 flex flex-col gap-1">
          <li
            v-for="f in failures"
            :key="f.id"
          >
            {{ f.nama ?? `Peserta #${f.id}` }}: {{ f.message }}
          </li>
        </ul>
      </InlineAlert>
      <div
        v-if="rows.items.some(ready)"
        class="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-2 md:px-6"
        :class="selected.length ? 'bg-primer-lembut' : ''"
      >
        <p
          class="text-sm text-teks"
          aria-live="polite"
        >
          {{ selected.length ? `${selected.length} nilai dipilih` : 'Periksa nilai akhirnya, lalu centang untuk memverifikasi beberapa sekaligus.' }}
        </p>
        <div
          v-if="selected.length"
          class="flex flex-wrap gap-2"
        >
          <BaseButton
            compact
            @click="openConfirm"
          >
            Verifikasi dan terbitkan {{ selected.length }} sertifikat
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
      <div class="border-t border-garis">
        <EvaluationRows
          v-model:selected="selected"
          :items="rows.items"
          :offset="(page - 1) * limit"
          :selectable="ready"
        />
      </div>
      <ListPager
        :page="page"
        :page-count="pageCount"
        :total="rows.total"
        noun="peserta di divisi ini"
        @go="go"
      />
    </template>

    <BaseDialog
      v-model:open="confirm.open"
      :title="`Verifikasi ${chosen.length} nilai`"
    >
      <div class="flex flex-col gap-4">
        <p class="text-base text-teks">
          Sertifikat diterbitkan dengan nomor berurutan, lalu setiap peserta diberi tahu lewat email. Nilai tidak bisa diubah lagi setelah sertifikat terbit.
        </p>
        <ul
          class="max-h-48 overflow-y-auto rounded-md border border-garis px-3 py-2 text-sm text-teks"
          aria-label="Nilai yang diverifikasi"
        >
          <li
            v-for="p in chosen"
            :key="p.id"
            class="flex justify-between gap-3 py-1"
          >
            <span>{{ p.nama }}</span>
            <span class="font-semibold tabular-nums">{{ p.evaluation?.nilaiAkhir }}</span>
          </li>
        </ul>
        <InlineAlert
          v-if="confirm.error"
          tone="bahaya"
        >
          {{ confirm.error }}
        </InlineAlert>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="confirm.open = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            :loading="confirm.saving"
            loading-text="Menerbitkan sertifikat…"
            @click="verify"
          >
            Verifikasi dan terbitkan
          </BaseButton>
        </div>
      </div>
    </BaseDialog>
  </GroupSection>
</template>
