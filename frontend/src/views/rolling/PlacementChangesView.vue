<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, onMounted, reactive, ref, useId, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createPlacementChange, dismissPlacementAnomaly, listPlacementAnomalies, listPlacementChanges, placementCandidates } from '../../api/placement-changes';
import { listDivisions } from '../../api/references';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import FilterCombobox from '../../components/FilterCombobox.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate } from '../../lib/format';
import { isTertuju } from '../../lib/placement-unit';
import { openRow } from '../../lib/row-link';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Rolling dan perbantuan peserta (workflow bagian 1). Rolling: pindah penempatan permanen, diusulkan divisi asal dan
// disetujui divisi tujuan. Perbantuan: peserta dipinjam sementara, diminta divisi yang butuh dan disetujui divisi asal.
// Keduanya lalu disetujui HRD. Detail dan tindakan persetujuan dibuka sebagai modal.
const auth = useAuthStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();
const isStaff = auth.hasRole('admin', 'hrd');
const formId = useId();

const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ status, jenis, page, limit, sort }) => listPlacementChanges({ status, jenis, page, limit, sort }),
  { params: { status: 'status', jenis: 'jenis' }, sort: '-createdAt' },
);
const statusOptions = [
  { value: 'diajukan', label: 'Diajukan' },
  { value: 'disetujui_divisi', label: 'Disetujui Divisi' },
  { value: 'disetujui', label: 'Disetujui' },
  { value: 'ditolak', label: 'Ditolak' },
];
const JENIS = { rolling: 'Rolling', perbantuan: 'Perbantuan' };
const placeOf = (division, workshop) => [division.name, workshop?.name].filter(Boolean).join(', ');
const period = (c) => (c.tanggalSelesai ? `${formatDate(c.tanggalMulai)} sampai ${formatDate(c.tanggalSelesai)}` : `Mulai ${formatDate(c.tanggalMulai)}`);
// Menandai usulan yang menunggu tindakan akun ini.
const needsMe = (c) => (c.status === 'diajukan' && (isStaff || isTertuju(auth.user, c))) || (c.status === 'disetujui_divisi' && isStaff);

// Dialog pengajuan. `koreksi` (HRD, 2026-11-20): rolling yang sudah terjadi di lapangan, bertanggal mundur dan langsung
// berlaku; `anomaliId` menandai temuan penempatan yang ditindaklanjuti.
const dialog = ref(false);
const blankForm = () => ({ jenis: 'rolling', participantId: null, toDivisionId: null, toWorkshopId: null, tanggalMulai: '', tanggalSelesai: '', alasan: '', koreksi: false, anomaliId: null });
const form = reactive(blankForm());
const isKoreksi = computed(() => isStaff && form.jenis === 'rolling' && form.koreksi);
const divisions = ref([]);
const candidates = ref([]);
const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const saving = ref(false);
onMounted(async () => {
  try {
    divisions.value = (await listDivisions()).items;
  } catch {
    divisions.value = [];
  }
});
async function loadCandidates() {
  form.participantId = null;
  try {
    candidates.value = await placementCandidates(form.jenis);
  } catch {
    candidates.value = [];
  }
}
// `prefillId` dari tombol "Usulkan rolling" di Peserta divisi (query `usul`): peserta langsung terpilih bila memenuhi syarat.
async function openCreate(prefillId = null, prefill = {}) {
  Object.assign(form, blankForm(), prefill);
  errors.value = {};
  formError.value = '';
  dialog.value = true;
  await loadCandidates();
  if (prefillId && candidates.value.some((c) => c.id === prefillId)) form.participantId = prefillId;
}
if (route.query.usul) {
  const { usul, ...rest } = route.query;
  router.replace({ query: rest });
  openCreate(Number(usul));
}
watch(() => form.jenis, () => { if (dialog.value) loadCandidates(); });

// Penempatan tidak sesuai absensi (2026-11-20): peserta yang absen di lokasi lain beberapa hari kerja berturut-turut
// menurut DBIS, kemungkinan sudah dirolling tetapi belum dicatat. Hanya HRD; tampil di atas daftar bila ada.
const anomalies = ref({ state: 'idle', items: [] });
const anomalySection = ref(null);
async function loadAnomalies() {
  if (!isStaff) return;
  try {
    anomalies.value = { state: 'ready', items: (await listPlacementAnomalies({ limit: 50 })).items };
  } catch {
    anomalies.value = { state: 'error', items: [] };
  }
}
onMounted(async () => {
  await loadAnomalies();
  // Tautan notifikasi membuka halaman ini dengan ?tab=anomali.
  if (route.query.tab === 'anomali') anomalySection.value?.scrollIntoView?.({ block: 'start' });
});
const anomalyText = (a) => `Tercatat di ${a.penempatan}, tetapi absen di ${a.lokasiNama} sejak ${formatDate(a.sejak)} (${a.hari} hari kerja).`;
function correct(a) {
  openCreate(a.participant.id, {
    koreksi: true, anomaliId: a.id, tanggalMulai: a.sejak,
    alasan: `Absensi DBIS menunjukkan peserta bekerja di ${a.lokasiNama} sejak ${formatDate(a.sejak)}, belum dicatat sebagai rolling.`,
  });
}
const dismissDialog = ref(false);
const dismiss = reactive({ anomaly: null, alasan: '', saving: false, error: '' });
function openDismiss(a) {
  Object.assign(dismiss, { anomaly: a, alasan: '', saving: false, error: '' });
  dismissDialog.value = true;
}
async function confirmDismiss() {
  dismiss.saving = true;
  dismiss.error = '';
  try {
    await dismissPlacementAnomaly(dismiss.anomaly.id, dismiss.alasan);
    toast.success(`Temuan ${dismiss.anomaly.participant.nama} diabaikan.`);
    dismissDialog.value = false;
    await loadAnomalies();
  } catch (error) {
    dismiss.error = error.details?.[0]?.message ?? error.message;
  } finally {
    dismiss.saving = false;
  }
}
watch(() => form.toDivisionId, () => { form.toWorkshopId = null; });
// Isian Peserta bisa diketik (permintaan pengguna 2026-11-12): nama atau kode dicari per kata, penempatan sebagai keterangan.
const candidateOptions = computed(() => candidates.value.map((c) => ({ value: c.id, label: `${c.nama} (${c.kodePeserta})`, hint: placeOf(c.division, c.workshop) })));
const chosen = computed(() => candidates.value.find((c) => c.id === form.participantId));
// Divisi pengusul perbantuan selalu menjadi tujuannya sendiri; rolling dan HRD memilih tujuan.
const fixedTarget = computed(() => !isStaff && form.jenis === 'perbantuan');
const targetDivision = computed(() => (fixedTarget.value ? auth.user.division?.id : form.toDivisionId));
// PIC yang terikat workshop hanya meminta perbantuan untuk workshopnya sendiri (aturan akses 2026-11-14).
const fixedWorkshop = computed(() => (fixedTarget.value ? auth.user.workshop ?? null : null));
const divisionOptions = computed(() => divisions.value.map((d) => ({ value: d.id, label: d.name })));
const workshopOptions = computed(() => {
  const division = divisions.value.find((d) => d.id === targetDivision.value);
  return [{ value: null, label: 'Tanpa workshop tertentu' }, ...(division?.workshops ?? []).filter((w) => w.isActive !== false).map((w) => ({ value: w.id, label: w.name }))];
});
const fieldIds = { participantId: 'f-peserta', toDivisionId: 'f-divisi', toWorkshopId: 'f-ws', tanggalMulai: 'f-mulai', tanggalSelesai: 'f-selesai', alasan: 'f-alasan' };
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: fieldIds[field] ?? 'f-peserta', message })));

async function submit() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    const created = await createPlacementChange({
      participantId: form.participantId, jenis: form.jenis, toDivisionId: fixedTarget.value ? undefined : form.toDivisionId,
      toWorkshopId: fixedWorkshop.value ? undefined : form.toWorkshopId, tanggalMulai: form.tanggalMulai, tanggalSelesai: form.jenis === 'perbantuan' ? form.tanggalSelesai : null, alasan: form.alasan,
      ...(isKoreksi.value ? { koreksi: true, anomaliId: form.anomaliId ?? undefined } : {}),
    });
    toast.success(isKoreksi.value ? 'Rolling koreksi dicatat dan penempatan peserta sudah diubah.' : 'Usulan dikirim ke divisi tertuju.');
    dialog.value = false;
    await Promise.all([load(), loadAnomalies()]);
    router.push({ name: 'rolling-detail', params: { id: created.id } });
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro>
      <BaseButton @click="openCreate()">
        Ajukan rolling atau perbantuan
      </BaseButton>
    </PageIntro>

    <section
      v-if="anomalies.items.length"
      ref="anomalySection"
      aria-labelledby="judul-anomali"
      class="scroll-mt-4 rounded-lg border border-garis bg-permukaan"
    >
      <div class="flex flex-col gap-1 border-b border-garis px-4 py-3 md:px-6">
        <h2
          id="judul-anomali"
          class="text-lg font-semibold"
        >
          Penempatan tidak sesuai absensi ({{ anomalies.items.length }})
        </h2>
        <p class="text-sm text-teks-lembut">
          Peserta ini absen di lokasi lain dari penempatannya menurut DBIS. Bila memang sudah dipindah, catat rolling koreksi dengan tanggal pindah sebenarnya.
        </p>
      </div>
      <ul class="divide-y divide-garis">
        <li
          v-for="a in anomalies.items"
          :key="a.id"
          class="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6"
        >
          <div class="flex min-w-0 flex-col gap-0.5">
            <span class="font-medium text-teks">{{ a.participant.nama }} <span class="font-mono text-sm font-normal text-teks-lembut whitespace-nowrap">{{ a.participant.kodePeserta }}</span></span>
            <span class="text-sm text-teks-lembut">{{ anomalyText(a) }}</span>
          </div>
          <div class="flex shrink-0 flex-col gap-2 sm:flex-row">
            <BaseButton
              variant="secondary"
              compact
              :aria-label="`Catat rolling koreksi ${a.participant.nama}`"
              @click="correct(a)"
            >
              Catat rolling koreksi
            </BaseButton>
            <BaseButton
              variant="text"
              compact
              :aria-label="`Abaikan temuan ${a.participant.nama}`"
              @click="openDismiss(a)"
            >
              Abaikan
            </BaseButton>
          </div>
        </li>
      </ul>
    </section>

    <section
      aria-label="Usulan rolling dan perbantuan"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StatusTabs
        :model-value="filters.status"
        :options="statusOptions"
        :counts="list.meta?.statusCounts"
        label="Tampilkan usulan"
        class="border-b border-garis"
        @update:model-value="apply({ status: $event, jenis: filters.jenis })"
      />
      <!-- Baris toolbar seperti halaman daftar lain: filter Jenis sebaris, tanpa label di atasnya (isiannya sudah menyebut
           pilihannya), dan jumlah usulan di kanan. -->
      <div class="flex flex-wrap items-center gap-2 border-b border-garis px-4 py-2.5 md:px-6">
        <BaseField
          v-slot="field"
          label="Jenis"
          hide-label
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.jenis"
            :options="[{ value: '', label: 'Rolling dan perbantuan' }, { value: 'rolling', label: 'Rolling' }, { value: 'perbantuan', label: 'Perbantuan' }]"
            class="sm:w-60"
            @update:model-value="apply({ status: filters.status, jenis: $event })"
          />
        </BaseField>
        <p
          v-if="list.state === 'ready'"
          class="ml-auto text-sm tabular-nums text-teks-lembut"
          aria-live="polite"
        >
          <span class="font-semibold text-teks">{{ list.total }}</span> usulan
        </p>
        <!-- Aksi halaman dari PageIntro (Ajukan rolling atau perbantuan) dipindah ke ujung kanan baris ini. -->
        <div
          id="aksi-daftar"
          class="contents"
        />
      </div>

      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat usulan…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar usulan tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
      <StateMessage
        v-else-if="!list.items.length"
        kind="empty"
        :message="hasFilter ? 'Tidak ada usulan yang cocok dengan filter ini.' : 'Belum ada usulan rolling atau perbantuan.'"
      >
        <BaseButton
          v-if="hasFilter"
          variant="secondary"
          @click="clear"
        >
          Hapus filter
        </BaseButton>
      </StateMessage>
      <template v-else>
        <ul class="divide-y divide-garis md:hidden">
          <li
            v-for="(c, i) in list.items"
            :key="c.id"
          >
            <RouterLink
              :to="{ name: 'rolling-detail', params: { id: c.id } }"
              class="relative flex flex-col gap-1 py-4 pr-4 pl-12 hover:bg-permukaan-2"
            >
              <span
                class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span class="flex flex-wrap items-center gap-2">
                <StatusChip :value="c.status" />
                <span class="text-sm font-medium text-teks">{{ JENIS[c.jenis] }}{{ c.koreksi ? ' koreksi' : '' }}</span>
                <span
                  v-if="needsMe(c)"
                  class="text-sm text-warn"
                >Menunggu Anda</span>
              </span>
              <span class="font-medium text-tautan">{{ c.participant.nama }}</span>
              <span class="text-sm text-teks-lembut">{{ placeOf(c.fromDivision, c.fromWorkshop) }} → {{ placeOf(c.toDivision, c.toWorkshop) }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">{{ period(c) }}</span>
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
                  Status
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Peserta
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Jenis
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Dari → ke
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Periode
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(c, i) in list.items"
                :key="c.id"
                class="cursor-pointer align-top hover:bg-permukaan-2"
                @click="openRow($event, () => router.push({ name: 'rolling-detail', params: { id: c.id } }))"
              >
                <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                  {{ offset + i + 1 }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="c.status" />
                  <span
                    v-if="needsMe(c)"
                    class="mt-1 block text-warn"
                  >Menunggu Anda</span>
                </td>
                <td class="px-3 py-2">
                  <RouterLink
                    :to="{ name: 'rolling-detail', params: { id: c.id } }"
                    class="font-medium text-tautan underline-offset-2 hover:underline"
                  >
                    {{ c.participant.nama }}
                  </RouterLink>
                  <span class="block font-mono text-teks-lembut whitespace-nowrap">{{ c.participant.kodePeserta }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ JENIS[c.jenis] }}{{ c.koreksi ? ' koreksi' : '' }}
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ placeOf(c.fromDivision, c.fromWorkshop) }} → {{ placeOf(c.toDivision, c.toWorkshop) }}
                </td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                  {{ period(c) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :per-page="perPage"
          :page-sizes="pageSizes"
          :total="list.total"
          noun="usulan"
          @go="apply({ status: filters.status, jenis: filters.jenis, page: $event })"
          @size="setPerPage"
        />
      </template>
    </section>

    <BaseDialog
      v-model:open="dialog"
      size="lg"
      :title="isKoreksi ? 'Catat rolling koreksi' : 'Ajukan rolling atau perbantuan'"
      :dirty="Boolean(form.participantId || form.alasan)"
    >
      <form
        :id="formId"
        class="flex flex-col gap-5"
        novalidate
        @submit.prevent="submit"
      >
        <ErrorSummary :errors="summary" />
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>
        <fieldset class="grid gap-1 lg:grid-cols-2 lg:gap-x-6">
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Jenis usulan
          </legend>
          <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
            <input
              v-model="form.jenis"
              type="radio"
              value="rolling"
              class="mt-1 size-4 accent-tautan"
            >
            <span>Rolling <span class="block text-sm text-teks-lembut">{{ isStaff ? 'Pindah penempatan permanen.' : 'Pindahkan peserta divisi Anda ke divisi atau workshop lain.' }} {{ isKoreksi ? 'Rolling koreksi langsung berlaku.' : 'Disetujui divisi tujuan lalu HRD.' }}</span></span>
          </label>
          <label class="flex min-h-11 items-start gap-3 py-2 text-base text-teks">
            <input
              v-model="form.jenis"
              type="radio"
              value="perbantuan"
              class="mt-1 size-4 accent-tautan"
            >
            <span>Perbantuan <span class="block text-sm text-teks-lembut">{{ isStaff ? 'Peserta dipinjam sementara oleh divisi lain.' : 'Minta bantuan peserta dari divisi lain untuk sementara.' }} Disetujui divisi asal peserta lalu HRD.</span></span>
          </label>
        </fieldset>
        <label
          v-if="isStaff && form.jenis === 'rolling'"
          class="-mt-2 flex min-h-11 items-start gap-3 text-base text-teks"
        >
          <input
            v-model="form.koreksi"
            type="checkbox"
            class="mt-1 size-4 accent-tautan"
          >
          <span>Rolling koreksi <span class="block text-sm text-teks-lembut">Peserta sudah pindah sebelum dicatat. Tanggal pindah boleh sudah lewat, dan penempatan langsung diubah tanpa persetujuan berjenjang.</span></span>
        </label>
        <BaseField
          id="f-peserta"
          v-slot="field"
          label="Peserta"
          :hint="candidateOptions.length ? '' : 'Belum ada peserta Aktif atau Siap Mulai yang bisa dipilih.'"
          :error="errors.participantId"
        >
          <FilterCombobox
            :id="field.id"
            v-model="form.participantId"
            :options="candidateOptions"
            noun="peserta"
            :all-option="false"
            type-to-search
            placeholder="Ketik nama atau kode peserta"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <p
          v-if="chosen"
          class="-mt-3 text-sm tabular-nums text-teks-lembut"
        >
          {{ placeOf(chosen.division, chosen.workshop) }}, periode PKL {{ formatDate(chosen.tanggalMasuk) }} sampai {{ formatDate(chosen.tanggalSelesai) }}.
        </p>
        <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_12rem_12rem]">
          <BaseField
            v-if="!fixedTarget"
            id="f-divisi"
            v-slot="field"
            label="Divisi tujuan"
            :error="errors.toDivisionId"
          >
            <SelectInput
              :id="field.id"
              v-model="form.toDivisionId"
              :options="divisionOptions"
              placeholder="Pilih divisi"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <p
            v-else
            class="text-sm text-teks-lembut md:pt-7"
          >
            Divisi tujuan: <span class="font-medium text-teks">{{ auth.user.division?.name }}</span> (divisi Anda).
          </p>
          <p
            v-if="fixedWorkshop"
            class="text-sm text-teks-lembut md:pt-7"
          >
            Workshop tujuan: <span class="font-medium text-teks">{{ fixedWorkshop.name }}</span> (workshop Anda).
          </p>
          <BaseField
            v-else
            id="f-ws"
            v-slot="field"
            label="Workshop tujuan"
            optional
            :error="errors.toWorkshopId"
          >
            <SelectInput
              :id="field.id"
              v-model="form.toWorkshopId"
              :options="workshopOptions"
              :disabled="!targetDivision"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            id="f-mulai"
            v-slot="field"
            :label="isKoreksi ? 'Tanggal pindah sebenarnya' : form.jenis === 'rolling' ? 'Tanggal efektif' : 'Mulai perbantuan'"
            :error="errors.tanggalMulai"
          >
            <TextInput
              :id="field.id"
              v-model="form.tanggalMulai"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-if="form.jenis === 'perbantuan'"
            id="f-selesai"
            v-slot="field"
            label="Akhir perbantuan"
            :error="errors.tanggalSelesai"
          >
            <TextInput
              :id="field.id"
              v-model="form.tanggalSelesai"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <BaseField
          id="f-alasan"
          v-slot="field"
          label="Alasan"
          :error="errors.alasan"
        >
          <TextArea
            :id="field.id"
            v-model="form.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </form>
      <template #footer>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            class="max-md:hidden"
            @click="dialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :form="formId"
            :loading="saving"
            :loading-text="isKoreksi ? 'Menyimpan…' : 'Mengirim…'"
          >
            {{ isKoreksi ? 'Catat rolling koreksi' : 'Kirim usulan' }}
          </BaseButton>
        </div>
      </template>
    </BaseDialog>

    <BaseDialog
      v-model:open="dismissDialog"
      :title="dismiss.anomaly ? `Abaikan temuan ${dismiss.anomaly.participant.nama}` : 'Abaikan temuan'"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmDismiss"
      >
        <p
          v-if="dismiss.anomaly"
          class="text-base text-teks"
        >
          {{ anomalyText(dismiss.anomaly) }} Temuan ini tidak muncul lagi selama peserta masih absen di lokasi yang sama.
        </p>
        <BaseField
          v-slot="field"
          label="Alasan"
          hint="Mis. pelatihan atau kunjungan sementara di lokasi itu."
          :error="dismiss.error"
        >
          <TextArea
            :id="field.id"
            v-model="dismiss.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="dismissDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="dismiss.saving"
            loading-text="Menyimpan…"
          >
            Abaikan temuan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <DetailOutlet
      list="rolling"
      @closed="load"
    />
  </div>
</template>
