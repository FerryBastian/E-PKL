<script setup>
import { computed, ref } from 'vue';
import { listAuditLogs } from '../../api/audit';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateTime } from '../../lib/format';
import { roleLabels } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';

const LIMIT = 30;
const { filters, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ entity, from, to, search, page, limit }) => listAuditLogs({ entity, from, to, search, page, limit, sort: '-createdAt' }),
  { params: { entity: 'data', from: 'dari', to: 'sampai', search: 'cari' }, limit: LIMIT },
);
const searchText = ref(filters.value.search);
// Di HP filter dilipat supaya daftar langsung terlihat; mulai 768px selalu tampil.
const filtersOpen = ref(false);
const activeFilters = computed(() => ['entity', 'from', 'to', 'search'].filter((key) => filters.value[key]).length);

// Nama tabel di audit log dibahasakan; `link` membuka halaman data bila ada.
const entities = {
  participants: { label: 'Peserta', link: (e) => e.entityId && { name: 'peserta-detail', params: { id: e.entityId } } },
  participant_documents: { label: 'Dokumen peserta', link: (e) => e.newValue?.participantId && { name: 'peserta-detail', params: { id: e.newValue.participantId } } },
  placement_requests: { label: 'Kebutuhan PKL', link: (e) => e.entityId && { name: 'kebutuhan-detail', params: { id: e.entityId } } },
  applications: { label: 'Pendaftaran', link: (e) => e.entityId && { name: 'pendaftaran-detail', params: { id: e.entityId } } },
  application_students: { label: 'Pelamar', link: (e) => e.entityId && { name: 'seleksi-detail', params: { id: e.entityId } } },
  interviews: { label: 'Interview' },
  extension_requests: { label: 'Perpanjangan' },
  letters: { label: 'Surat' },
  orientation_sessions: { label: 'Sesi pembekalan', link: (e) => e.entityId && { name: 'pembekalan-detail', params: { id: e.entityId } } },
  orientation_attendees: { label: 'Kehadiran pembekalan' },
  mou: { label: 'MOU' },
  users: { label: 'Pengguna' },
  majors: { label: 'Jurusan' },
  settings: { label: 'Pengaturan' },
  notification_outbox: { label: 'Pesan keluar' },
};
const entityOptions = [{ value: '', label: 'Semua data' }, ...Object.entries(entities).map(([value, e]) => ({ value, label: e.label }))];
const actionLabels = {
  create: 'Dibuat', update: 'Diubah', status: 'Status diubah', submit: 'Diajukan', review: 'Direview', publish: 'Kuota dibuka', fulfilled: 'Kuota terpenuhi',
  approve: 'Disetujui', reject: 'Ditolak', validate: 'Divalidasi', expire: 'Kedaluwarsa otomatis', archive: 'Diarsipkan', register: 'Mendaftar akun',
  reset_password: 'Kata sandi diatur ulang', data_diri: 'Data diri dikirim peserta', update_penempatan: 'Penempatan atau tanggal diubah', dbis: 'Status DBIS diubah',
  invite: 'Diundang pembekalan', attendance: 'Kehadiran dicatat', terverifikasi: 'Dokumen diverifikasi', ditolak: 'Dokumen ditolak',
  switch_account: 'Superadmin demo memakai akun ini', switch_back: 'Superadmin demo kembali ke akunnya',
};
const entityLabel = (entry) => entities[entry.entity]?.label ?? entry.entity;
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
    <PageIntro
      description="Catatan setiap perubahan data penting: siapa, kapan, nilai lama dan baru, serta alasannya."
    />

    <section
      aria-label="Audit log"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <div class="flex items-center justify-between gap-3 border-b border-garis px-4 py-3 md:hidden">
        <span class="text-sm text-teks-lembut">{{ activeFilters ? `${activeFilters} filter aktif` : 'Tanpa filter tambahan' }}</span>
        <BaseButton
          variant="secondary"
          :aria-expanded="filtersOpen ? 'true' : 'false'"
          aria-controls="filter-daftar"
          @click="filtersOpen = !filtersOpen"
        >
          {{ filtersOpen ? 'Tutup filter' : 'Filter dan cari' }}
        </BaseButton>
      </div>
      <form
        id="filter-daftar"
        class="gap-4 border-b border-garis px-4 py-4 md:grid sm:grid-cols-2 lg:grid-cols-4 md:px-6"
        :class="filtersOpen ? 'grid' : 'hidden'"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          label="Jenis data"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.entity"
            :options="entityOptions"
            @update:model-value="apply({ entity: $event })"
          />
        </BaseField>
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
        <BaseField
          v-slot="field"
          label="Cari tindakan atau alasan"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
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
            <div class="flex min-w-0 flex-col gap-1">
              <p class="text-sm text-teks">
                <span class="font-medium">{{ actionLabel(entry.action) }}</span>
                <span class="text-teks-lembut">, </span>
                <RouterLink
                  v-if="entityLink(entry)"
                  :to="entityLink(entry)"
                  class="inline-flex min-h-11 items-center text-primer underline-offset-2 hover:underline md:min-h-0"
                >
                  {{ entityLabel(entry) }} #{{ entry.entityId }}
                </RouterLink>
                <template v-else>
                  {{ entityLabel(entry) }}<template v-if="entry.entityId">
                    #{{ entry.entityId }}
                  </template>
                </template>
              </p>
              <p class="text-sm text-teks-lembut">
                Oleh {{ actor(entry) }}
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
                <summary class="inline-flex min-h-11 cursor-pointer items-center text-primer md:min-h-0 md:py-1">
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
          :total="list.total"
          noun="catatan"
          @go="apply({ page: $event })"
        />
      </template>
    </section>
  </div>
</template>
