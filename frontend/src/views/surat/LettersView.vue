<script setup>
import { computed, ref, watch } from 'vue';
import View from '@carbon/icons/es/view/16';
import { approveLetter, approveSendLetters, listLetters, reprintLetter, sendLetter } from '../../api/letters';
import BaseDialog from '../../components/BaseDialog.vue';
import { useFilePreviewStore } from '../../stores/file-preview';
import { useToastStore } from '../../stores/toast';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectionBar from '../../components/SelectionBar.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import { chipGroup, chipItem } from '../../components/button-classes';
import { formatDate, formatDateTime } from '../../lib/format';
import { letterOrigins, letterTypeLabels } from '../../lib/status';
import PermohonanDialog from './PermohonanDialog.vue';
import { useUrlList } from '../../lib/use-url-list';

const toast = useToastStore();
// Status dinamai menurut pekerjaannya (2026-11-18): halaman ini dipakai untuk memantau surat yang belum sampai ke
// penerimanya. Nilai di server tetap draft, disetujui, dan terkirim.
const statusOptions = [{ value: 'draft', label: 'Perlu disetujui' }, { value: 'disetujui', label: 'Belum dikirim' }, { value: 'terkirim', label: 'Terkirim' }];
// `pending` = masih di antrean; `ditahan` = dicatat saat pengiriman email dan WhatsApp dimatikan (MESSAGING_PAUSED).
const sentTo = (letter, status) => letter.deliveries.filter((d) => (status === 'pending' ? !['sent', 'failed', 'ditahan'].includes(d.status) : d.status === status)).map((d) => d.recipient);
function chipOf(letter) {
  if (letter.status === 'draft') return { label: 'Perlu disetujui', tone: 'warn' };
  // Surat yang emailnya ditahan tetap Disetujui (2026-11-19) supaya bisa dikirim lagi setelah pengiriman dinyalakan.
  if (letter.status !== 'terkirim') return sentTo(letter, 'ditahan').length ? { label: 'Ditahan', tone: 'warn' } : { label: 'Belum dikirim', tone: 'warn' };
  if (sentTo(letter, 'failed').length) return { label: 'Gagal terkirim', tone: 'bahaya' };
  if (sentTo(letter, 'ditahan').length) return { label: 'Ditahan', tone: 'warn' };
  if (sentTo(letter, 'pending').length) return { label: 'Sedang dikirim', tone: 'info' };
  return { label: 'Terkirim', tone: 'sukses' };
}
// Penerima (2026-11-18, menggantikan "N dari M email terkirim"): sebelum dikirim, email yang akan dituju; sesudahnya,
// hasil pengiriman per email. Tanpa email tujuan, HRD diarahkan melengkapi email kontak sekolah.
function recipientLine(letter) {
  const heldBefore = letter.status !== 'terkirim' ? sentTo(letter, 'ditahan') : [];
  if (heldBefore.length) return { text: `Ditahan, belum dikirim ke ${heldBefore.join(', ')}. Kirim lagi setelah pengiriman email dinyalakan.`, tone: 'warn' };
  if (letter.status !== 'terkirim') {
    return letter.penerima?.length ? { text: `Akan dikirim ke ${letter.penerima.join(', ')}`, tone: '' } : { text: 'Belum ada email tujuan.', tone: 'warn', missing: true };
  }
  const failed = sentTo(letter, 'failed');
  const sent = sentTo(letter, 'sent');
  const waiting = sentTo(letter, 'pending');
  const held = sentTo(letter, 'ditahan');
  const parts = [];
  if (failed.length) parts.push(`Gagal terkirim ke ${failed.join(', ')}`);
  if (held.length) parts.push(`Ditahan, belum dikirim ke ${held.join(', ')}`);
  if (waiting.length) parts.push(`Sedang dikirim ke ${waiting.join(', ')}`);
  if (sent.length) {
    const last = letter.deliveries.map((d) => d.sentAt).filter(Boolean).sort().at(-1);
    parts.push(`Terkirim ke ${sent.join(', ')}${last && !failed.length && !waiting.length && !held.length ? `, ${formatDateTime(last)}` : ''}`);
  }
  return { text: parts.join('; ') || 'Belum ada catatan pengiriman.', tone: failed.length ? 'bahaya' : held.length ? 'warn' : '', retry: failed.length > 0 };
}
// Asal surat dari prosesnya, dengan pembuat dan penyetujunya (workflow bagian 12). Surat balasan dan perpanjangan dibuat
// otomatis tanpa persetujuan, jadi tidak disebut penyetujunya.
function originOf(letter) {
  const o = letterOrigins[letter.type];
  const by = letter.pembuat?.name;
  let text = o.tempat ? `Dibuat ${by ?? 'HRD'} ${o.tempat}` : `Otomatis saat ${by ? `${by} ${o.oleh}` : o.saat}`;
  if (!o.langsungSetuju && letter.status !== 'draft' && letter.penyetuju) text += `, disetujui ${letter.penyetuju.name}`;
  return text;
}
// Jenis surat sebagai deretan tombol pilih yang selalu terlihat (permintaan pengguna 2026-11-12, menggantikan dropdown
// asal surat): setiap surat jelas masuk kelompok mana dan bisa disaring sekali klik. Label sama dengan judul baris surat,
// urutan mengikuti alur (letterOrigins); tab di atasnya tetap untuk status. Jenis yang tidak punya surat di saringan ini
// disembunyikan supaya deretnya tidak ramai (2026-11-18), kecuali yang sedang dipilih.
const typeChips = computed(() => {
  const counts = list.value.meta?.typeCounts ?? {};
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return [
    { value: '', label: 'Semua jenis', count: total },
    ...Object.keys(letterOrigins).map((value) => ({ value, label: letterTypeLabels[value], count: counts[value] ?? 0 }))
      .filter((c) => c.count || filters.value.type === c.value),
  ];
});
const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ type, status, search, page, limit }) => listLetters({ type, status, search, page, limit, sort: 'antrean' }),
  { params: { type: 'jenis', status: 'status', search: 'cari' } },
);

// Setujui dan kirim beberapa surat sekaligus. Hanya Draft dan Disetujui yang sudah punya email tujuan yang bisa
// dicentang (yang belum punya pasti gagal dikirim); pilihan dilepas saat barisnya tidak tampil lagi (pindah halaman,
// filter, atau surat sudah terkirim).
const pending = (letter) => ['draft', 'disetujui'].includes(letter.status) && letter.penerima?.length > 0;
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
    const result = await fn();
    toast.success(message ?? result?.message);
    await load();
  } catch (error) {
    downloadError.value = error.message;
  } finally {
    busy.value = '';
  }
}

// Surat permohonan peserta ke sekolah, untuk satu atau beberapa kuota sekaligus (PermohonanDialog, 2026-11-16).
const dialog = ref(false);
function openPermohonan() {
  dialog.value = true;
}
async function onPermohonanCreated(message) {
  toast.success(message);
  await load();
}
const files = useFilePreviewStore();
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro>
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
        @update:model-value="apply({ status: $event })"
      />
      <ListToolbar
        :search="filters.search"
        search-label="Cari nomor, peserta, atau sekolah"
        :total="list.state === 'ready' ? list.total : null"
        noun="surat"
        @update:search="apply({ search: $event })"
      />
      <div
        role="group"
        aria-label="Saring menurut jenis surat"
        :class="[chipGroup, 'border-b border-garis px-4 py-3 md:flex-wrap md:px-6']"
      >
        <button
          v-for="c in typeChips"
          :key="c.value || 'semua'"
          type="button"
          :class="chipItem((filters.type ?? '') === c.value)"
          :aria-pressed="(filters.type ?? '') === c.value ? 'true' : 'false'"
          @click="apply({ type: c.value })"
        >
          {{ c.label }}
          <span
            v-if="list.meta"
            class="tabular-nums"
          >{{ c.count }}</span>
        </button>
      </div>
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
        :message="hasFilter ? 'Tidak ada surat yang cocok dengan filter ini.' : 'Belum ada surat. Surat balasan dibuat otomatis saat calon peserta PKL diterima; surat lain dibuat dari halaman ini atau detail peserta.'"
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
        <label
          v-if="pendingRows.length"
          class="flex cursor-pointer items-center border-b border-garis pl-1 pr-4 text-sm text-teks-lembut md:pl-3 md:pr-6"
        >
          <span class="flex size-11 shrink-0 items-center justify-center">
            <input
              type="checkbox"
              class="size-4 rounded-sm accent-tautan"
              :checked="allChecked"
              :indeterminate="selected.length > 0 && !allChecked"
              @change="selected = $event.target.checked ? pendingRows.map((l) => l.id) : []"
            >
          </span>
          Pilih semua surat yang bisa disetujui dan dikirim di halaman ini
        </label>
        <ul class="divide-y divide-garis">
          <li
            v-for="(letter, i) in list.items"
            :key="letter.id"
            class="relative flex flex-col gap-2 py-3 pr-4 md:pr-6 xl:flex-row xl:items-center xl:gap-4"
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
                class="size-4 rounded-sm accent-tautan"
                :aria-label="`Pilih surat ${letter.nomor}`"
              >
            </label>
            <span
              class="absolute top-3 text-sm tabular-nums text-teks-samar"
              :class="pendingRows.length ? 'left-12 md:left-14' : 'left-4 md:left-6'"
              aria-hidden="true"
            >{{ offset + i + 1 }}</span>
            <!-- Mulai 1280px status dan tombol di kanan teks; di bawahnya di bawah teks, karena di 1024px (sidebar 256px) kolom
                 teks tinggal sekitar 110px bila keduanya berdampingan. -->
            <!-- Empat baris: jenis dan peserta (yang dicari HRD), nomor/sekolah/tanggal, penerima email, lalu asal surat
                 beserta pembuat dan penyetujunya (dipotong bila panjang, teks lengkap di tooltip). -->
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="truncate font-medium text-teks">
                {{ letterTypeLabels[letter.type] }}<template v-if="letter.participant">, {{ letter.participant.nama }} ({{ letter.participant.kodePeserta }})</template>
              </span>
              <span class="truncate text-sm tabular-nums text-teks-lembut">
                <span class="font-mono text-teks">{{ letter.nomor }}</span><template v-if="letter.school">, {{ letter.school.name }}</template>, {{ formatDate(letter.tanggal) }}
              </span>
              <span
                data-penerima
                class="text-sm [overflow-wrap:anywhere]"
                :class="{ warn: 'font-medium text-warn', bahaya: 'font-medium text-bahaya' }[recipientLine(letter).tone] ?? 'text-teks-lembut'"
              >
                {{ recipientLine(letter).text }}
                <RouterLink
                  v-if="recipientLine(letter).missing && letter.school"
                  :to="{ name: 'sekolah-detail', params: { id: letter.school.id } }"
                  class="font-medium text-tautan underline underline-offset-2"
                >Isi email kontak {{ letter.school.name }}</RouterLink>
                <!-- Surat yang gagal sudah berstatus Terkirim; pengiriman ulangnya lewat Pesan keluar, disaring nomor surat. -->
                <RouterLink
                  v-if="recipientLine(letter).retry"
                  :to="{ name: 'pesan-keluar', query: { status: 'failed', cari: letter.nomor } }"
                  class="font-medium text-tautan underline underline-offset-2"
                >Kirim ulang di Pesan keluar</RouterLink>
              </span>
              <!-- Surat dari pendaftaran menyebut nomor registrasinya, nomor yang dipakai HRD dan sekolah saat saling menghubungi. -->
              <span
                data-asal
                class="truncate text-sm text-teks-lembut"
                :title="originOf(letter)"
              >
                {{ originOf(letter) }}<template v-if="letter.application">, pengajuan <span class="whitespace-nowrap font-mono">{{ letter.application.noRegistrasi }}</span></template>
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <StatusChip
                :value="letter.status"
                :label="chipOf(letter).label"
                :tone="chipOf(letter).tone"
              />
            </div>
            <div class="flex flex-wrap gap-2 max-md:[&>*]:flex-1 xl:contents">
              <div class="flex flex-col gap-2 empty:hidden sm:flex-row">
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
                <!-- Draft yang isinya tidak pas: data dibetulkan di tempat asalnya, lalu PDF dibuat lagi (2026-11-13). -->
                <BaseButton
                  v-if="letter.status === 'draft'"
                  variant="secondary"
                  compact
                  :loading="busy === `r${letter.id}`"
                  loading-text="Mencetak…"
                  :aria-label="`Cetak ulang surat ${letter.nomor} dari data terbaru`"
                  title="Buat ulang PDF dari data peserta, sekolah, kebutuhan PKL, dan identitas perusahaan saat ini"
                  @click="act(`r${letter.id}`, () => reprintLetter(letter.id), 'Surat dicetak ulang dari data terbaru.')"
                >
                  Cetak ulang
                </BaseButton>
                <BaseButton
                  v-if="letter.status === 'disetujui' && letter.penerima?.length"
                  variant="secondary"
                  compact
                  :loading="busy === `s${letter.id}`"
                  loading-text="Mengirim…"
                  :aria-label="`Kirim surat ${letter.nomor}`"
                  @click="act(`s${letter.id}`, () => sendLetter(letter.id))"
                >
                  Kirim
                </BaseButton>
              </div>
              <BaseButton
                variant="secondary"
                compact
                class="shrink-0"
                @click="files.openFile(letter.file)"
              >
                <AppIcon :icon="View" />
                Lihat PDF
              </BaseButton>
            </div>
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :per-page="perPage"
          :page-sizes="pageSizes"
          :total="list.total"
          noun="surat"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
        <SelectionBar
          :count="selected.length"
          noun="surat"
          @clear="selected = []"
        >
          <BaseButton
            compact
            @click="openBulk"
          >
            Setujui dan kirim {{ selected.length }} surat
          </BaseButton>
        </SelectionBar>
      </template>
    </section>
    <PermohonanDialog
      v-model:open="dialog"
      @created="onPermohonanCreated"
    />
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
