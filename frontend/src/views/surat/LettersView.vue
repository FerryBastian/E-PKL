<script setup>
import { ref } from 'vue';
import Download from '@carbon/icons/es/download/16';
import { downloadFile } from '../../api/files';
import { approveLetter, generateLetter, listLetters, sendLetter } from '../../api/letters';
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
        <ul class="divide-y divide-garis">
          <li
            v-for="(letter, i) in list.items"
            :key="letter.id"
            class="relative flex flex-col gap-2 pr-4 pl-12 py-3 md:flex-row md:items-center md:gap-4 md:pr-6 md:pl-16"
          >
            <span
              class="absolute left-4 top-3 text-sm tabular-nums text-teks-samar md:left-6"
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
  </div>
</template>
