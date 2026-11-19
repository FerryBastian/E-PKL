<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, onMounted, reactive, ref, useId, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createPlacementChange, listPlacementChanges, placementCandidates } from '../../api/placement-changes';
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

// Dialog pengajuan.
const dialog = ref(false);
const form = reactive({ jenis: 'rolling', participantId: null, toDivisionId: null, toWorkshopId: null, tanggalMulai: '', tanggalSelesai: '', alasan: '' });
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
async function openCreate(prefillId = null) {
  Object.assign(form, { jenis: 'rolling', participantId: null, toDivisionId: null, toWorkshopId: null, tanggalMulai: '', tanggalSelesai: '', alasan: '' });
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
    });
    toast.success('Usulan dikirim ke divisi tertuju.');
    dialog.value = false;
    await load();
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
                <span class="text-sm font-medium text-teks">{{ JENIS[c.jenis] }}</span>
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
                  {{ JENIS[c.jenis] }}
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
      title="Ajukan rolling atau perbantuan"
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
            <span>Rolling <span class="block text-sm text-teks-lembut">{{ isStaff ? 'Pindah penempatan permanen.' : 'Pindahkan peserta divisi Anda ke divisi atau workshop lain.' }} Disetujui divisi tujuan lalu HRD.</span></span>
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
            :label="form.jenis === 'rolling' ? 'Tanggal efektif' : 'Mulai perbantuan'"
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
            loading-text="Mengirim…"
          >
            Kirim usulan
          </BaseButton>
        </div>
      </template>
    </BaseDialog>

    <DetailOutlet
      list="rolling"
      @closed="load"
    />
  </div>
</template>
