<script setup>
import { ref } from 'vue';
import Download from '@carbon/icons/es/download/16';
import { downloadFile } from '../../api/files';
import { listLetters } from '../../api/letters';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate } from '../../lib/format';
import { letterTypeLabels } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';

const typeOptions = [{ value: '', label: 'Semua jenis' }, ...Object.entries(letterTypeLabels).map(([value, label]) => ({ value, label }))];
const { filters, hasFilter, list, pageCount, load, apply, clear } = useUrlList(
  ({ type, search, page, limit }) => listLetters({ type, search, page, limit, sort: '-createdAt' }),
  { params: { type: 'jenis', search: 'cari' } },
);
const searchText = ref(filters.value.search);

const downloadError = ref('');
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
    <form
      class="flex flex-col gap-4 sm:flex-row sm:items-end"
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
        :message="hasFilter ? 'Tidak ada surat yang cocok dengan filter ini.' : 'Belum ada surat. Surat balasan dibuat otomatis saat pelamar diterima.'"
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
            v-for="letter in list.items"
            :key="letter.id"
            class="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:gap-4 md:px-6"
          >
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
  </div>
</template>
