<script setup>
import { computed } from 'vue';
import { listAuditLogs } from '../../api/audit';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate, formatDateTime } from '../../lib/format';
import { roleLabels } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';

// Bawaan 50 baris (sebelumnya 30) supaya pilihan 20/50/100 berlaku di sini juga.
const LIMIT = 50;
const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ entity, from, to, search, page, limit }) => listAuditLogs({ entity, from, to, search, page, limit, sort: '-createdAt' }),
  { params: { entity: 'data', from: 'dari', to: 'sampai', search: 'cari' }, limit: LIMIT },
);
const clearPanel = () => apply({ entity: '', from: '', to: '' });

// Nama tabel di audit log dibahasakan; `link` membuka halaman data bila ada.
const entities = {
  participants: { label: 'Peserta', link: (e) => e.entityId && { name: 'peserta-detail', params: { id: e.entityId } } },
  participant_documents: { label: 'Dokumen peserta', link: (e) => e.newValue?.participantId && { name: 'peserta-detail', params: { id: e.newValue.participantId } } },
  placement_requests: { label: 'Kebutuhan PKL', link: (e) => e.entityId && { name: 'kebutuhan-detail', params: { id: e.entityId } } },
  applications: { label: 'Pendaftaran', link: (e) => e.entityId && { name: 'pendaftaran-detail', params: { id: e.entityId } } },
  application_students: { label: 'Calon peserta PKL', link: (e) => e.entityId && { name: 'seleksi-detail', params: { id: e.entityId } } },
  interviews: { label: 'Interview' },
  extension_requests: { label: 'Perpanjangan' },
  letters: { label: 'Surat' },
  orientation_sessions: { label: 'Sesi pembekalan', link: (e) => e.entityId && { name: 'pembekalan-detail', params: { id: e.entityId } } },
  orientation_attendees: { label: 'Kehadiran pembekalan' },
  mou: { label: 'MOU' },
  users: { label: 'Pengguna' },
  majors: { label: 'Jurusan' },
  divisions: { label: 'Divisi' },
  settings: { label: 'Pengaturan' },
  notification_outbox: { label: 'Pesan keluar' },
};
const entityOptions = [{ value: '', label: 'Semua data' }, ...Object.entries(entities).map(([value, e]) => ({ value, label: e.label }))];
const actionLabels = {
  create: 'Dibuat', update: 'Diubah', status: 'Status diubah', submit: 'Diajukan', review: 'Direview', publish: 'Program PKL dibuka', fulfilled: 'Kuota terpenuhi',
  approve: 'Disetujui', reject: 'Ditolak', validate: 'Divalidasi', expire: 'Kedaluwarsa otomatis', archive: 'Diarsipkan', register: 'Mendaftar akun',
  reset_password: 'Kata sandi diatur ulang', data_diri: 'Data diri dikirim peserta', update_penempatan: 'Penempatan atau tanggal diubah', dbis: 'Status DBIS diubah',
  invite: 'Diundang pembekalan', attendance: 'Kehadiran dicatat', terverifikasi: 'Dokumen diverifikasi', ditolak: 'Dokumen ditolak',
  switch_account: 'Superadmin demo memakai akun ini', switch_back: 'Superadmin demo kembali ke akunnya',
  aspek_penilaian: 'Kompetensi penilaian diubah',
};
const entityLabel = (entry) => entities[entry.entity]?.label ?? entry.entity;
const activeFilters = computed(() => [
  filters.value.entity && { key: 'entity', label: entityLabel(filters.value) },
  filters.value.from && { key: 'from', label: `Dari ${formatDate(filters.value.from)}` },
  filters.value.to && { key: 'to', label: `Sampai ${formatDate(filters.value.to)}` },
].filter(Boolean));
const entityLink = (entry) => entities[entry.entity]?.link?.(entry) || null;
const actionLabel = (action) => actionLabels[action] ?? action;

// Nilai lama dan baru per field. Nama field dibiarkan apa adanya supaya jejak audit tetap persis.
const show = (value) => {
  if (value === null || value === undefined || value === '') return 'kosong';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
};
function changes(entry) {
  const oldValue = entry.oldValue && typeof entry.oldValue === 'object' ? entry.oldValue : {};
  const newValue = entry.newValue && typeof entry.newValue === 'object' ? entry.newValue : {};
  return [...new Set([...Object.keys(oldValue), ...Object.keys(newValue)])].map((field) => ({
    field, before: field in oldValue ? show(oldValue[field]) : null, after: field in newValue ? show(newValue[field]) : null,
  }));
}
const actor = (entry) => (entry.user ? `${entry.user.name} (${roleLabels[entry.user.role] ?? entry.user.role})` : 'Sistem atau tautan publik');
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <section
      aria-label="Audit log"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <ListToolbar
        :search="filters.search"
        search-label="Cari tindakan atau alasan"
        :total="list.state === 'ready' ? list.total : null"
        noun="catatan"
        :active="activeFilters"
        :inline-keys="['entity']"
        @update:search="apply({ search: $event })"
        @remove="apply({ [$event]: '' })"
        @clear="clearPanel"
      >
        <template #inline>
          <BaseField
            v-slot="field"
            label="Jenis data"
            hide-label
          >
            <SelectInput
              :id="field.id"
              :model-value="filters.entity"
              :options="entityOptions"
              @update:model-value="apply({ entity: $event })"
            />
          </BaseField>
        </template>
        <BaseField
          v-slot="field"
          label="Dari tanggal"
        >
          <TextInput
            :id="field.id"
            :model-value="filters.from"
            type="date"
            :max="filters.to || undefined"
            @update:model-value="apply({ from: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Sampai tanggal"
        >
          <TextInput
            :id="field.id"
            :model-value="filters.to"
            type="date"
            :min="filters.from || undefined"
            @update:model-value="apply({ to: $event })"
          />
        </BaseField>
      </ListToolbar>
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat audit log…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Audit log tidak dapat dimuat. Periksa rentang tanggal dan koneksi, lalu coba lagi."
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
        :message="hasFilter ? 'Tidak ada catatan yang cocok dengan filter ini.' : 'Belum ada catatan. Setiap perubahan status, tanggal, penempatan, dan data penting tercatat di sini.'"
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
            v-for="(entry, i) in list.items"
            :key="entry.id"
            class="relative flex flex-col gap-2 pr-4 pl-12 py-3 md:grid md:grid-cols-[11rem_1fr] md:gap-x-6 md:pr-6 md:pl-16"
          >
            <span
              class="absolute left-4 top-3 text-sm tabular-nums text-teks-samar md:left-6"
              aria-hidden="true"
            >{{ offset + i + 1 }}</span>
            <span class="text-sm tabular-nums text-teks-lembut">{{ formatDateTime(entry.createdAt) }}</span>
            <!-- Dua baris: tindakan, data, dan pelakunya sebaris; nilai yang tercatat bisa dibuka di bawahnya. -->
            <div class="flex min-w-0 flex-col gap-0.5">
              <p class="text-sm text-teks">
                <span class="font-medium">{{ actionLabel(entry.action) }}</span>
                <span class="text-teks-lembut">, </span>
                <RouterLink
                  v-if="entityLink(entry)"
                  :to="entityLink(entry)"
                  class="inline-flex min-h-11 items-center text-tautan underline-offset-2 hover:underline md:min-h-0"
                >
                  {{ entityLabel(entry) }} #{{ entry.entityId }}
                </RouterLink>
                <template v-else>
                  {{ entityLabel(entry) }}<template v-if="entry.entityId">
                    #{{ entry.entityId }}
                  </template>
                </template>
                <span class="text-teks-lembut"> oleh {{ actor(entry) }}</span>
              </p>
              <p
                v-if="entry.reason"
                class="max-w-prose text-sm text-teks"
              >
                Alasan: {{ entry.reason }}
              </p>
              <details
                v-if="changes(entry).length"
                class="text-sm"
              >
                <summary class="inline-flex min-h-11 cursor-pointer items-center text-tautan underline-offset-2 hover:underline md:min-h-0 md:py-0.5">
                  Lihat {{ changes(entry).length }} nilai yang tercatat
                </summary>
                <dl class="mt-2 grid gap-x-4 gap-y-1 rounded-md bg-permukaan-2 p-3 sm:grid-cols-[minmax(8rem,auto)_1fr]">
                  <template
                    v-for="c in changes(entry)"
                    :key="c.field"
                  >
                    <dt class="font-mono text-xs text-teks-lembut sm:pt-0.5">
                      {{ c.field }}
                    </dt>
                    <dd class="break-words text-teks">
                      <template v-if="c.before !== null && c.after !== null">
                        {{ c.before }} <span class="text-teks-lembut">menjadi</span> {{ c.after }}
                      </template>
                      <template v-else-if="c.after !== null">
                        {{ c.after }}
                      </template>
                      <template v-else>
                        {{ c.before }} <span class="text-teks-lembut">(nilai lama)</span>
                      </template>
                    </dd>
                  </template>
                </dl>
              </details>
            </div>
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :per-page="perPage"
          :page-sizes="pageSizes"
          :total="list.total"
          noun="catatan"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
      </template>
    </section>
  </div>
</template>
