<script setup>
import { computed, ref, watch } from 'vue';
import Download from '@carbon/icons/es/download/16';
import { downloadFile } from '../../api/files';
import { approveLetter, approveSendLetters, generateLetter, listLetters, sendLetter } from '../../api/letters';
import { listRequests } from '../../api/requests';
import { listSchools } from '../../api/schools';
import BaseDialog from '../../components/BaseDialog.vue';
import { useToastStore } from '../../stores/toast';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate } from '../../lib/format';
import { letterTypeLabels } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';

const toast = useToastStore();
const statusOptions = [{ value: 'draft', label: 'Draft' }, { value: 'disetujui', label: 'Disetujui' }, { value: 'terkirim', label: 'Terkirim' }];
const typeOptions = [{ value: '', label: 'Semua jenis' }, ...Object.entries(letterTypeLabels).map(([value, label]) => ({ value, label }))];
const { filters, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ type, status, search, page, limit }) => listLetters({ type, status, search, page, limit, sort: '-createdAt' }),
  { params: { type: 'jenis', status: 'status', search: 'cari' } },
);
const searchText = ref(filters.value.search);

// Setujui dan kirim beberapa surat sekaligus. Hanya Draft dan Disetujui yang bisa dicentang; pilihan dilepas saat
// barisnya tidak tampil lagi (pindah halaman, filter, atau surat sudah terkirim).
const pending = (letter) => ['draft', 'disetujui'].includes(letter.status);
const selected = ref([]);
const pendingRows = computed(() => list.value.items.filter(pending));
const chosen = computed(() => list.value.items.filter((l) => selected.value.includes(l.id)));
const allChecked = computed(() => pendingRows.value.length > 0 && selected.value.length === pendingRows.value.length);
watch(() => list.value.items, (items) => {
  const keep = new Set(items.filter(pending).map((l) => l.id));
  selected.value = selected.value.filter((id) => keep.has(id));
});
const bulk = ref({ open: false, saving: false, error: '' });
const failures = ref([]);
function openBulk() {
  failures.value = [];
  bulk.value = { open: true, saving: false, error: '' };
}
async function approveSend() {
  bulk.value.saving = true;
  bulk.value.error = '';
  try {
    const { data, message } = await approveSendLetters(chosen.value.map((l) => l.id));
    if (data.berhasil.length) toast.success(message);
    failures.value = data.gagal;
    selected.value = [];
    bulk.value.open = false;
    await load();
  } catch (error) {
    bulk.value.error = error.message;
  } finally {
    bulk.value.saving = false;
  }
}

const downloadError = ref('');
const busy = ref('');
async function act(key, fn, message) {
  downloadError.value = '';
  busy.value = key;
  try {
    await fn();
    toast.success(message);
    await load();
  } catch (error) {
    downloadError.value = error.message;
  } finally {
    busy.value = '';
  }
}

// Surat permohonan peserta ke sekolah: pilih sekolah dan kuota yang sudah disetujui atau dibuka.
const dialog = ref(false);
const form = ref({ schoolId: null, requestId: null });
const choices = ref({ schools: [], quotas: [] });
const formError = ref('');
const saving = ref(false);
async function openPermohonan() {
  form.value = { schoolId: null, requestId: null };
  formError.value = '';
  dialog.value = true;
  try {
    const [schools, quotas] = await Promise.all([listSchools({ limit: 100, sort: 'name' }), listRequests({ limit: 100, sort: '-updatedAt' })]);
    choices.value = {
      schools: schools.items.map((x) => ({ value: x.id, label: x.name })),
      quotas: quotas.items.filter((q) => ['disetujui', 'dibuka'].includes(q.status)).map((q) => ({ value: q.id, label: `${q.nomor}, ${q.division.name}${q.workshop ? ` ${q.workshop.name}` : ''}` })),
    };
  } catch (error) {
    formError.value = error.message;
  }
}
async function savePermohonan() {
  formError.value = '';
  if (!form.value.schoolId || !form.value.requestId) {
    formError.value = 'Pilih sekolah dan kuota.';
    return;
  }
  saving.value = true;
  try {
    const { message } = await generateLetter({ type: 'permohonan', ...form.value });
    toast.success(message);
    dialog.value = false;
    await load();
  } catch (error) {
    formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
async function download(letter) {
  downloadError.value = '';
  try {
    await downloadFile(letter.file.id, letter.file.originalName);
  } catch (error) {
    downloadError.value = error.message;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro
      description="Surat balasan, keterangan, pengembalian, dan perpanjangan dibuat otomatis dari alur peserta. Surat berstatus Draft perlu disetujui sebelum dikirim."
    >
      <BaseButton @click="openPermohonan">
        Buat surat permohonan
      </BaseButton>
    </PageIntro>

    <InlineAlert
      v-if="downloadError"
      tone="bahaya"
    >
      {{ downloadError }}
    </InlineAlert>

    <section
      aria-label="Daftar surat"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StatusTabs
        :model-value="filters.status"
        :options="statusOptions"
        :counts="list.meta?.statusCounts"
        label="Saring menurut status"
        class="border-b border-garis"
        @update:model-value="apply({ status: $event })"
      />
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:flex-wrap sm:items-end md:px-6"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          label="Jenis surat"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.type"
            :options="typeOptions"
            class="sm:w-48"
            @update:model-value="apply({ type: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Cari nomor, peserta, atau sekolah"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
              class="sm:w-72"
            />
            <BaseButton
              type="submit"
              variant="secondary"
            >
              Cari
            </BaseButton>
          </div>
        </BaseField>
      </form>
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat daftar surat…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
        :message="hasFilter ? 'Tidak ada surat yang cocok dengan filter ini.' : 'Belum ada surat. Surat balasan dibuat otomatis saat pelamar diterima; surat lain dibuat dari halaman ini atau detail peserta.'"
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
        <InlineAlert
          v-if="failures.length"
          tone="warn"
          :title="`${failures.length} surat tidak terkirim`"
          class="mx-4 mt-4 md:mx-6"
        >
          <ul class="mt-1 flex flex-col gap-1">
            <li
              v-for="f in failures"
              :key="f.id"
            >
              {{ f.nomor ?? `Surat #${f.id}` }}: {{ f.message }}
            </li>
          </ul>
        </InlineAlert>
        <div
          v-if="pendingRows.length"
          class="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-garis px-4 py-2 md:px-6"
          :class="selected.length ? 'bg-primer-lembut' : ''"
        >
          <label class="flex min-h-11 items-center gap-3 text-sm text-teks">
            <input
              type="checkbox"
              class="size-4 rounded-sm accent-primer"
              :checked="allChecked"
              :indeterminate="selected.length > 0 && !allChecked"
              @change="selected = $event.target.checked ? pendingRows.map((l) => l.id) : []"
            >
            <span aria-live="polite">{{ selected.length ? `${selected.length} surat dipilih` : 'Pilih semua surat Draft dan Disetujui di halaman ini' }}</span>
          </label>
          <div
            v-if="selected.length"
            class="flex flex-wrap gap-2"
          >
            <BaseButton
              compact
              @click="openBulk"
            >
              Setujui dan kirim {{ selected.length }} surat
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
        <ul class="divide-y divide-garis">
          <li
            v-for="(letter, i) in list.items"
            :key="letter.id"
            class="relative flex flex-col gap-2 py-3 pr-4 md:flex-row md:items-center md:gap-4 md:pr-6"
            :class="[pendingRows.length ? 'pl-20 md:pl-24' : 'pl-12 md:pl-16', selected.includes(letter.id) ? 'bg-primer-lembut' : '']"
          >
            <label
              v-if="pending(letter)"
              class="absolute left-1 top-0 flex size-11 cursor-pointer items-center justify-center md:left-3"
            >
              <input
                v-model="selected"
                type="checkbox"
                :value="letter.id"
                class="size-4 rounded-sm accent-primer"
                :aria-label="`Pilih surat ${letter.nomor}`"
              >
            </label>
            <span
              class="absolute top-3 text-sm tabular-nums text-teks-samar"
              :class="pendingRows.length ? 'left-12 md:left-14' : 'left-4 md:left-6'"
              aria-hidden="true"
            >{{ offset + i + 1 }}</span>
            <div class="flex flex-1 flex-col gap-0.5">
              <span class="font-mono text-sm text-teks">{{ letter.nomor }}</span>
              <span class="text-sm text-teks">
                {{ letterTypeLabels[letter.type] }}<template v-if="letter.participant">, {{ letter.participant.nama }} ({{ letter.participant.kodePeserta }})</template>
              </span>
              <span class="text-sm tabular-nums text-teks-lembut">{{ letter.school?.name }}, {{ formatDate(letter.tanggal) }}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <StatusChip :value="letter.status" />
              <span class="text-sm tabular-nums text-teks-lembut">
                {{ letter.deliveries.filter((x) => x.status === 'sent').length }} dari {{ letter.deliveries.length }} email terkirim
              </span>
            </div>
            <div class="flex flex-col gap-2 sm:flex-row">
              <BaseButton
                v-if="letter.status === 'draft'"
                variant="secondary"
                compact
                :loading="busy === `a${letter.id}`"
                loading-text="Menyimpan…"
                :aria-label="`Setujui surat ${letter.nomor}`"
                @click="act(`a${letter.id}`, () => approveLetter(letter.id), 'Surat disetujui.')"
              >
                Setujui
              </BaseButton>
              <BaseButton
                v-if="letter.status === 'disetujui'"
                variant="secondary"
                compact
                :loading="busy === `s${letter.id}`"
                loading-text="Mengirim…"
                :aria-label="`Kirim surat ${letter.nomor}`"
                @click="act(`s${letter.id}`, () => sendLetter(letter.id), 'Surat dikirim ke penerima.')"
              >
                Kirim
              </BaseButton>
            </div>
            <BaseButton
              variant="secondary"
              compact
              @click="download(letter)"
            >
              <AppIcon :icon="Download" />
              Unduh PDF
            </BaseButton>
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :total="list.total"
          noun="surat"
          @go="apply({ page: $event })"
        />
      </template>
    </section>
    <BaseDialog
      v-model:open="dialog"
      title="Buat surat permohonan peserta PKL"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="savePermohonan"
      >
        <p class="text-base text-teks">
          Surat dibuat sebagai draft berisi penempatan, jurusan, jumlah, periode, dan batas pendaftaran dari kuota yang dipilih.
        </p>
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Sekolah tujuan"
        >
          <SelectInput
            :id="field.id"
            v-model="form.schoolId"
            :options="choices.schools"
            placeholder="Pilih sekolah"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Kuota"
        >
          <SelectInput
            :id="field.id"
            v-model="form.requestId"
            :options="choices.quotas"
            placeholder="Pilih kuota yang disetujui atau dibuka"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="dialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="saving"
            loading-text="Membuat…"
          >
            Buat draft surat
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
    <BaseDialog
      v-model:open="bulk.open"
      :title="`Setujui dan kirim ${chosen.length} surat`"
    >
      <div class="flex flex-col gap-4">
        <p class="text-base text-teks">
          Surat Draft disetujui atas nama Anda, lalu semua surat dikirim ke email penerimanya dengan lampiran PDF. Surat yang sudah terkirim tidak bisa ditarik.
        </p>
        <ul
          class="max-h-48 overflow-y-auto rounded-md border border-garis px-3 py-2 text-sm text-teks"
          aria-label="Surat yang dikirim"
        >
          <li
            v-for="l in chosen"
            :key="l.id"
            class="py-1"
          >
            <span class="font-mono">{{ l.nomor }}</span>
            <span class="text-teks-lembut">, {{ letterTypeLabels[l.type] }}<template v-if="l.participant">, {{ l.participant.nama }}</template></span>
          </li>
        </ul>
        <InlineAlert
          v-if="bulk.error"
          tone="bahaya"
        >
          {{ bulk.error }}
        </InlineAlert>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="bulk.open = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            :loading="bulk.saving"
            loading-text="Mengirim surat…"
            @click="approveSend"
          >
            Setujui dan kirim
          </BaseButton>
        </div>
      </div>
    </BaseDialog>
  </div>
</template>
