<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, reactive, ref, useId } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { listNurturings, nurturingCandidates, reportNurturing } from '../../api/nurturings';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import FilterCombobox from '../../components/FilterCombobox.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { nurturingCategoryLabels, nurturingResultLabels } from '../../lib/status';
import { today } from '../../lib/today';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Nurturing (review klien butir 6): Divisi atau HRD melaporkan pelanggaran peserta Aktif, HRD memanggil siswa lalu
// mencatat hasilnya. Detail dan tindak lanjut HRD dibuka sebagai modal di atas daftar ini.
const auth = useAuthStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();
const isStaff = auth.hasRole('admin', 'hrd');
const formId = useId();

const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ status, search, page, limit, sort }) => listNurturings({ status, search, page, limit, sort }),
  { params: { status: 'status', search: 'cari' }, sort: '-createdAt' },
);
const statusOptions = [
  { value: 'dilaporkan', label: 'Dilaporkan' },
  { value: 'dijadwalkan', label: 'Dijadwalkan' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'dibatalkan', label: 'Dibatalkan' },
];
const placement = (p) => [p.division.name, p.workshop?.name].filter(Boolean).join(', ');
// Keterangan singkat per baris: yang perlu dikerjakan HRD, jadwal panggilan, atau hasilnya.
function summaryOf(n) {
  if (n.status === 'dijadwalkan') return `Dipanggil ${formatDate(n.tanggal)}, ${n.waktu} WIB`;
  if (n.status === 'selesai') return `Hasil: ${nurturingResultLabels[n.hasil]}`;
  if (n.status === 'dibatalkan') return 'Dibatalkan';
  return isStaff ? 'Menunggu dijadwalkan' : 'Menunggu HRD menjadwalkan';
}
const emptyMessage = computed(() => (hasFilter.value
  ? 'Tidak ada nurturing yang cocok dengan filter ini.'
  : 'Belum ada laporan nurturing. Laporkan pelanggaran peserta yang perlu dibina HRD.'));

// Dialog laporan.
const dialog = ref(false);
// Kategori null supaya pilihan menampilkan "Pilih kategori" (nilai '' tidak cocok dengan opsi mana pun dan tampil kosong).
const blank = () => ({ participantId: null, kategori: null, tanggalKejadian: today(), kronologi: '' });
const form = reactive(blank());
const search = ref('');
const candidates = ref({ state: 'loading', items: [] });
const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const saving = ref(false);
async function loadCandidates() {
  candidates.value = { ...candidates.value, state: 'loading' };
  try {
    candidates.value = { state: 'ready', items: await nurturingCandidates(search.value || undefined) };
  } catch {
    candidates.value = { state: 'error', items: [] };
  }
}
// Satu isian Peserta yang bisa diketik (permintaan pengguna 2026-11-11): ketikan mencari nama atau kode peserta di server
// dan hasilnya langsung tampil sebagai pilihan.
let searchTimer;
function onSearch(value) {
  if (value === search.value) return;
  search.value = value;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadCandidates, 300);
}
// `prefillId` dari tombol "Laporkan pelanggaran" di detail peserta (query `lapor`).
async function openReport(prefillId = null) {
  Object.assign(form, blank());
  search.value = '';
  errors.value = {};
  formError.value = '';
  dialog.value = true;
  await loadCandidates();
  if (prefillId && candidates.value.items.some((c) => c.id === prefillId)) form.participantId = prefillId;
}
if (route.query.lapor) {
  const { lapor, ...rest } = route.query;
  router.replace({ query: rest });
  openReport(Number(lapor));
}
const candidateOptions = computed(() => candidates.value.items.map((c) => ({ value: c.id, label: `${c.nama} (${c.kodePeserta})`, hint: c.division.name })));
const categoryOptions = Object.entries(nurturingCategoryLabels).map(([value, label]) => ({ value, label }));
const fieldIds = { participantId: 'n-peserta', kategori: 'n-kategori', tanggalKejadian: 'n-tanggal', kronologi: 'n-kronologi' };
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: fieldIds[field] ?? 'n-peserta', message })));

async function submit() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    const created = await reportNurturing({ ...form });
    toast.success(isStaff ? 'Laporan dicatat. Jadwalkan pemanggilan siswa.' : 'Laporan dikirim ke HRD.');
    dialog.value = false;
    await load();
    router.push({ name: 'nurturing-detail', params: { id: created.id } });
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
    <PageIntro :description="isStaff ? 'Laporan pelanggaran dari Divisi dan HRD. Panggil siswa, lalu catat hasilnya.' : 'Laporkan pelanggaran peserta divisi Anda. HRD memanggil siswa dan mencatat hasilnya.'">
      <BaseButton @click="openReport()">
        Laporkan pelanggaran
      </BaseButton>
    </PageIntro>

    <section
      aria-label="Laporan nurturing"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StatusTabs
        :model-value="filters.status"
        :options="statusOptions"
        :counts="list.meta?.statusCounts"
        label="Tampilkan nurturing"
        class="border-b border-garis"
        @update:model-value="apply({ status: $event, search: filters.search })"
      />
      <ListToolbar
        :search="filters.search"
        search-label="Cari nama atau kode peserta"
        :total="list.state === 'ready' ? list.total : null"
        noun="laporan"
        @update:search="apply({ status: filters.status, search: $event })"
      />

      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat laporan nurturing…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar nurturing tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
        :message="emptyMessage"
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
            v-for="(n, i) in list.items"
            :key="n.id"
          >
            <RouterLink
              :to="{ name: 'nurturing-detail', params: { id: n.id } }"
              class="relative flex flex-col gap-1 py-4 pr-4 pl-12 hover:bg-permukaan-2"
            >
              <span
                class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span class="flex flex-wrap items-center gap-2">
                <StatusChip :value="n.status" />
                <span class="text-sm font-medium text-teks">{{ nurturingCategoryLabels[n.kategori] }}</span>
              </span>
              <span class="font-medium text-tautan">{{ n.participant.nama }}</span>
              <span class="text-sm text-teks-lembut">{{ placement(n.participant) }}</span>
              <span class="text-sm tabular-nums text-teks-lembut">{{ summaryOf(n) }}</span>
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
                  Kategori
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Kejadian
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Keterangan
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(n, i) in list.items"
                :key="n.id"
                class="cursor-pointer align-top hover:bg-permukaan-2"
                @click="openRow($event, () => router.push({ name: 'nurturing-detail', params: { id: n.id } }))"
              >
                <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                  {{ offset + i + 1 }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="n.status" />
                </td>
                <td class="px-3 py-2">
                  <RouterLink
                    :to="{ name: 'nurturing-detail', params: { id: n.id } }"
                    class="font-medium text-tautan underline-offset-2 hover:underline"
                  >
                    {{ n.participant.nama }}
                  </RouterLink>
                  <span class="block text-teks-lembut"><span class="font-mono whitespace-nowrap">{{ n.participant.kodePeserta }}</span>, {{ placement(n.participant) }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ nurturingCategoryLabels[n.kategori] }}
                </td>
                <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
                  {{ formatDate(n.tanggalKejadian) }}
                </td>
                <td class="px-3 py-2 tabular-nums text-teks">
                  {{ summaryOf(n) }}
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
          noun="laporan"
          @go="apply({ status: filters.status, search: filters.search, page: $event })"
          @size="setPerPage"
        />
      </template>
    </section>

    <BaseDialog
      v-model:open="dialog"
      size="lg"
      title="Laporkan pelanggaran"
      :dirty="Boolean(form.participantId || form.kronologi)"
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
        <div class="grid gap-4 md:grid-cols-2">
          <BaseField
            id="n-peserta"
            v-slot="field"
            label="Peserta"
            hint="Hanya peserta yang sedang PKL (status Aktif)."
            :error="errors.participantId || (candidates.state === 'error' ? 'Daftar peserta tidak dapat dimuat. Tutup dialog lalu coba lagi.' : '')"
            class="md:col-span-2"
          >
            <FilterCombobox
              :id="field.id"
              v-model="form.participantId"
              :options="candidateOptions"
              noun="peserta"
              :all-option="false"
              type-to-search
              placeholder="Ketik nama atau kode peserta"
              :loading="candidates.state === 'loading'"
              empty-text="Belum ada peserta Aktif yang bisa dilaporkan."
              :invalid="field.invalid"
              :described-by="field.describedBy"
              @search="onSearch"
            />
          </BaseField>
          <BaseField
            id="n-kategori"
            v-slot="field"
            label="Kategori pelanggaran"
            :error="errors.kategori"
          >
            <SelectInput
              :id="field.id"
              v-model="form.kategori"
              :options="categoryOptions"
              placeholder="Pilih kategori"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            id="n-tanggal"
            v-slot="field"
            label="Tanggal kejadian"
            :error="errors.tanggalKejadian"
          >
            <TextInput
              :id="field.id"
              v-model="form.tanggalKejadian"
              type="date"
              :max="today()"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <BaseField
          id="n-kronologi"
          v-slot="field"
          label="Kronologi"
          hint="Apa yang terjadi, kapan, dan siapa saksinya. Hanya dibaca HRD dan Divisi, tidak ditampilkan ke instansi."
          :error="errors.kronologi"
        >
          <TextArea
            :id="field.id"
            v-model="form.kronologi"
            :rows="4"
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
            {{ isStaff ? 'Catat laporan' : 'Kirim ke HRD' }}
          </BaseButton>
        </div>
      </template>
    </BaseDialog>

    <DetailOutlet
      list="nurturing"
      @closed="load"
    />
  </div>
</template>
