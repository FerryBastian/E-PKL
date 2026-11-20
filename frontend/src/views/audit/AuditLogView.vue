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
  // Jenis data yang dulu tampil sebagai nama tabel (audit 2026-11-19).
  schools: { label: 'Sekolah dan kampus', link: (e) => e.entityId && { name: 'sekolah-detail', params: { id: e.entityId } } },
  mou_proposals: { label: 'Proposal MOU', link: (e) => e.entityId && { name: 'proposal-mou-detail', params: { id: e.entityId } } },
  nurturings: { label: 'Nurturing', link: (e) => e.entityId && { name: 'nurturing-detail', params: { id: e.entityId } } },
  placement_changes: { label: 'Rolling dan perbantuan', link: (e) => e.entityId && { name: 'rolling-detail', params: { id: e.entityId } } },
  placement_anomalies: { label: 'Penempatan tidak sesuai absensi', link: () => ({ name: 'rolling', query: { tab: 'anomali' } }) },
  message_threads: { label: 'Chat instansi', link: (e) => e.entityId && { name: 'pesan-instansi-detail', params: { id: e.entityId } } },
  messages: { label: 'Pesan chat' },
  worktime_validations: { label: 'Validasi rekap absensi' },
  student_profiles: { label: 'Profil pendaftar mandiri' },
  job_mappings: { label: 'Pemetaan jabatan' },
  companies: { label: 'Perusahaan' },
};
const entityOptions = [{ value: '', label: 'Semua data' }, ...Object.entries(entities).map(([value, e]) => ({ value, label: e.label }))];
const actionLabels = {
  create: 'Dibuat', update: 'Diubah', status: 'Status diubah', submit: 'Diajukan', review: 'Direview', publish: 'Program PKL dibuka', fulfilled: 'Kuota terpenuhi',
  approve: 'Disetujui', reject: 'Ditolak', validate: 'Divalidasi', expire: 'Kedaluwarsa otomatis', archive: 'Diarsipkan', register: 'Mendaftar akun',
  reset_password: 'Kata sandi diatur ulang', data_diri: 'Data diri dikirim peserta', update_penempatan: 'Penempatan atau tanggal diubah', dbis: 'Status DBIS diubah',
  invite: 'Diundang pembekalan', attendance: 'Kehadiran dicatat', terverifikasi: 'Dokumen diverifikasi', ditolak: 'Dokumen ditolak',
  switch_account: 'Superadmin demo memakai akun ini', switch_back: 'Superadmin demo kembali ke akunnya',
  aspek_penilaian: 'Kompetensi penilaian diubah',
  // Tindakan yang dulu tampil sebagai kode mentah (audit 2026-11-19).
  delete: 'Dihapus', hapus: 'Dihapus', close: 'Pendaftaran ditutup', schedule: 'Dijadwalkan', complete: 'Hasil dicatat', cancel: 'Dibatalkan',
  dibuka_hrd: 'Dibuka HRD', penilaian: 'Nilai dikirim', penilaian_dikembalikan: 'Nilai dikembalikan', koreksi_penilaian: 'Nilai dikoreksi',
  sertifikat_terbit: 'Sertifikat terbit', minta_data_diri: 'Data diri diminta', unggah_hrd: 'Dokumen diunggah HRD', revisi_hrd: 'Direvisi HRD', perbantuan: 'Perbantuan dicatat',
  // 2026-11-20: kuota program, rolling koreksi, temuan penempatan, surat pernyataan di pembekalan, dan daftar divisi.
  tambah_kuota: 'Kuota ditambah', kurangi_kuota: 'Kuota dikembalikan', koreksi: 'Rolling koreksi', abaikan: 'Temuan diabaikan', terdeteksi: 'Temuan terdeteksi',
  tanda_tangan_pembekalan: 'Surat pernyataan ditandatangani', gabung_divisi: 'Divisi digabung', ganti_nama: 'Nama diganti',
  reprint: 'Dicetak ulang', export: 'Data diunduh', unduh_uang_saku: 'Data uang saku diunduh', format_nomor: 'Format nomor diubah',
  sinkron_dbis: 'Disinkronkan dari DBIS', setujui_gabung_instansi: 'Permintaan bergabung disetujui', tolak_gabung_instansi: 'Permintaan bergabung ditolak',
};
const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ entity, from, to, search, page, limit }) => listAuditLogs({ entity, from, to, search, ...labelMatches(search), page, limit, sort: '-createdAt' }),
  { params: { entity: 'data', from: 'dari', to: 'sampai', search: 'cari' }, limit: LIMIT },
);
const clearPanel = () => apply({ entity: '', from: '', to: '' });

const entityLabel = (entry) => entities[entry.entity]?.label ?? entry.entity;
const activeFilters = computed(() => [
  filters.value.entity && { key: 'entity', label: entityLabel(filters.value) },
  filters.value.from && { key: 'from', label: `Dari ${formatDate(filters.value.from)}` },
  filters.value.to && { key: 'to', label: `Sampai ${formatDate(filters.value.to)}` },
].filter(Boolean));
// Rentang terbalik ditolak server; pesannya menyebut penyebabnya, bukan koneksi (audit 2026-11-19).
const rangeReversed = computed(() => Boolean(filters.value.from && filters.value.to && filters.value.from > filters.value.to));
const entityLink = (entry) => entities[entry.entity]?.link?.(entry) || null;
const actionLabel = (action) => actionLabels[action] ?? action;

// Pencarian mencocokkan teks yang terlihat: kode tindakan dan jenis data yang labelnya memuat kata kunci ikut dikirim
// (audit 2026-11-19; dulu "Disetujui" tidak menemukan tindakan `approve`).
function labelMatches(search) {
  const term = String(search ?? '').trim().toLowerCase();
  if (!term) return {};
  const codes = (labels) => Object.entries(labels).filter(([, label]) => label.toLowerCase().includes(term)).map(([code]) => code).join(',');
  return { aksi: codes(actionLabels), jenis: codes(Object.fromEntries(Object.entries(entities).map(([key, e]) => [key, e.label]))) };
}

// Nilai lama dan baru per field. Nama field asli tetap ditulis kecil di samping labelnya supaya jejak audit tetap persis;
// isian yang nilainya tidak berubah tidak ditampilkan (audit 2026-11-19).
const show = (value) => {
  if (value === null || value === undefined || value === '') return 'kosong';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
};
const FIELD_LABELS = {
  status: 'Status', nomor: 'Nomor', fileId: 'Berkas', reviewNote: 'Catatan pemeriksaan', participantId: 'Peserta', schoolId: 'Sekolah',
  divisionId: 'Divisi', workshopId: 'Workshop', toDivisionId: 'Divisi tujuan', toWorkshopId: 'Workshop tujuan', requestId: 'Kebutuhan PKL',
  tanggalMulai: 'Tanggal mulai', tanggalBerakhir: 'Tanggal berakhir', tanggalSelesai: 'Tanggal selesai', tanggalMasuk: 'Tanggal masuk',
  tanggalSelesaiBaru: 'Tanggal selesai baru', jumlah: 'Jumlah', kategori: 'Kategori', alasan: 'Alasan', keterangan: 'Keterangan',
  name: 'Nama', nama: 'Nama', email: 'Email', role: 'Peran', isActive: 'Aktif', judul: 'Judul', catatan: 'Catatan', kehadiran: 'Kehadiran',
  nilaiAkhir: 'Nilai akhir', batasPendaftaran: 'Batas pendaftaran', closeReason: 'Alasan ditutup', fromInstitution: 'Diunggah instansi',
};
const fieldLabel = (field) => FIELD_LABELS[field] ?? field.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
function changes(entry) {
  // Catatan lama bisa berupa satu nilai (mis. pengaturan sebelum 2026-11-19), bukan objek per field.
  const asObject = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : value === null || value === undefined ? {} : { nilai: value });
  const oldValue = asObject(entry.oldValue);
  const newValue = asObject(entry.newValue);
  return [...new Set([...Object.keys(oldValue), ...Object.keys(newValue)])]
    .map((field) => ({
      field, label: fieldLabel(field), before: field in oldValue ? show(oldValue[field]) : null, after: field in newValue ? show(newValue[field]) : null,
    }))
    .filter((c) => !(c.before !== null && c.after !== null && c.before === c.after));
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
        :message="rangeReversed ? 'Tanggal Sampai lebih awal dari tanggal Dari. Ubah salah satu tanggalnya.' : 'Audit log tidak dapat dimuat. Periksa koneksi, lalu coba lagi.'"
      >
        <BaseButton
          v-if="!rangeReversed"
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
                    <dt class="text-teks-lembut sm:pt-0.5">
                      {{ c.label }} <span class="font-mono text-xs">{{ c.field }}</span>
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
