<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import ErrorFilled from '@carbon/icons/es/error--filled/16';
import View from '@carbon/icons/es/view/16';
import * as participantsApi from '../../api/participants';
import { setDbisActivation } from '../../api/dbis';
import { approveLetter, generateLetter, listLetters, reprintLetter, sendLetter } from '../../api/letters';
import { listNurturings } from '../../api/nurturings';
import { listDivisions } from '../../api/references';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import LocalFileField from '../../components/LocalFileField.vue';
import SelectInput from '../../components/SelectInput.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate, formatDateLong, formatDateTime, formatPeriod } from '../../lib/format';
import { documentLabels, letterTypeLabels, nurturingCategoryLabels, nurturingResultLabels, ownerLabels, participantSteps, statusLabel, violationSentence } from '../../lib/status';
import { applicantRoute } from '../../lib/applicant-route';
import { today } from '../../lib/today';
import { useFilePreviewStore } from '../../stores/file-preview';
import { useToastStore } from '../../stores/toast';
import DataDiriDialog from './DataDiriDialog.vue';
import ExtensionDialog from './ExtensionDialog.vue';

const route = useRoute();
const toast = useToastStore();
// Laci yang sedang bergeser keluar masih terpasang saat alamatnya sudah berganti, jadi id terakhir dipertahankan.
const id = computed((previous) => (route.params.id ? Number(route.params.id) : previous));

const page = ref({ state: 'loading', p: null, history: [] });
const divisions = ref([]);
async function load() {
  try {
    const [p, history] = await Promise.all([participantsApi.getParticipant(id.value), participantsApi.participantHistory(id.value)]);
    page.value = { state: 'ready', p, history: history.items };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', p: null, history: [] };
  }
}
watch(id, load, { immediate: true });
const p = computed(() => page.value.p);

// HRD melengkapi data diri (kolom sheet DATA DIRI PKL). Dibuka dari halaman Data Diri PKL (query bagian=data-diri),
// kartu Data diri dan rekening menjadi kartu pertama (2026-12-29) dan fokus berada di tombol Ubah data diri.
const dataFirst = route.query.bagian === 'data-diri';
// Semua isian ditampilkan, juga yang kosong, supaya HRD melihat apa yang belum lengkap.
const dataGroups = computed(() => {
  const x = p.value;
  return [
    { title: 'Identitas', rows: [
      { label: 'Nama sesuai KTP/KK', value: x.namaKtp },
      { label: 'NIK', key: 'nik' },
      { label: 'NISN/NIM', value: x.nisnNim, mono: true },
      { label: 'Tempat lahir', value: x.tempatLahir },
      { label: 'Tanggal lahir', value: x.tanggalLahir && formatDateLong(x.tanggalLahir) },
      { label: 'Jurusan', value: x.major?.name },
      { label: 'Alamat', value: x.alamat },
    ] },
    { title: 'Kontak', rows: [
      { label: 'Nomor HP', value: x.phone },
      { label: 'Email', value: x.email },
      { label: 'Email terverifikasi', value: x.emailVerifiedAt && formatDateTime(x.emailVerifiedAt), empty: 'Belum' },
      { label: 'Orang tua/wali', value: x.namaOrangTua, note: x.pekerjaanOrangTua },
      { label: 'Nomor HP wali', value: x.phoneWali },
    ] },
    { title: 'Uang saku dan rekening', rows: [
      { label: 'No rekening', value: x.noRekening, mono: true },
      { label: 'Bank', value: x.bankName },
      { label: 'Atas nama', value: x.namaPemilikRekening, note: ownerLabels[x.hubunganPemilik] },
      { label: 'Uang saku', value: uangSakuLabel[x.butuhUangSaku], empty: 'Belum memilih di surat pernyataan', note: x.alasanUangSaku && `Alasan: ${x.alasanUangSaku}` },
    ] },
    { title: 'BPJS dan administrasi', rows: [
      { label: 'Status BPJS', value: x.statusBpjs },
      ...(typeof x.suratPernyataan === 'boolean' ? [{ label: 'Surat pernyataan di sheet', value: x.suratPernyataan ? 'Sudah diserahkan' : 'Belum diserahkan' }] : []),
      { label: 'Akun DBIS', key: 'dbis' },
      { label: 'Pengajuan', key: 'pengajuan', empty: 'Tidak ada, data impor' },
    ] },
  ];
});
const dataDialog = ref(false);
const dataButton = ref(null);
async function onDataSaved(updated) {
  await refresh(updated);
  toast.success('Data diri disimpan.');
}
watch(() => page.value.state === 'ready' && route.query.bagian === 'data-diri', async (go) => {
  if (!go) return;
  await nextTick();
  dataButton.value?.$el?.focus?.({ preventScroll: true });
}, { immediate: true });
// NIK disamarkan sampai HRD memintanya, supaya tidak terbaca orang di sekitar layar.
const showNik = ref(false);
watch(id, () => { showNik.value = false; });
const maskNik = (nik) => `${'•'.repeat(Math.max(nik.length - 4, 0))}${nik.slice(-4)}`;
const place = computed(() => [p.value.division.name, p.value.workshop?.name].filter(Boolean).join(', '));
const stopped = computed(() => (['mengundurkan_diri', 'dikembalikan'].includes(p.value.status) ? { label: statusLabel(p.value.status) } : null));
async function refresh(updated) {
  page.value.p = updated;
  page.value.history = (await participantsApi.participantHistory(id.value)).items;
}

const actionError = ref('');
const busy = ref('');
async function run(key, fn, success) {
  actionError.value = '';
  busy.value = key;
  try {
    const result = await fn();
    if (result) await refresh(result);
    toast.success(typeof success === 'function' ? success(result) : success);
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = '';
  }
}
const files = useFilePreviewStore();
// Verifikasi terakhir yang melengkapi syarat memindahkan peserta ke Data Lengkap otomatis (2026-11-20); toast menyebutnya.
const verify = (type) => {
  const before = p.value.status;
  return run(`verify-${type}`, () => participantsApi.verifyDocument(id.value, type, { status: 'terverifikasi' }), (updated) => (
    before === 'menunggu_data' && updated.status === 'data_lengkap'
      ? `${documentLabels[type]} diverifikasi. Status peserta menjadi Data Lengkap.`
      : `${documentLabels[type]} diverifikasi.`
  ));
};
const toggleDbis = () => run('dbis', () => setDbisActivation(id.value, p.value.dbisStatus === 'aktif' ? 'belum' : 'aktif'), 'Status akun DBIS disimpan.');
// Minta lengkapi data (2026-11-13): tautan form data diri dikirim ke WhatsApp dan/atau email peserta, dan HRD bisa
// menyalinnya, terutama untuk peserta impor tanpa kontak. Rinciannya ditampilkan di dialog.
const linkResult = ref(null);
const linkDialog = ref(false);
async function requestLink() {
  actionError.value = '';
  busy.value = 'link';
  try {
    const { data, message } = await participantsApi.requestDataLink(id.value);
    linkResult.value = { ...data, message };
    linkDialog.value = true;
    toast.success('Tautan data diri dibuat.');
    participantsApi.participantHistory(id.value).then((h) => { page.value.history = h.items; }).catch(() => {});
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = '';
  }
}
const copyError = ref('');
async function copyLink() {
  copyError.value = '';
  try {
    await navigator.clipboard.writeText(linkResult.value.url);
    toast.success('Tautan disalin.');
  } catch {
    copyError.value = 'Tautan tidak bisa disalin otomatis. Pilih teksnya lalu salin manual.';
  }
}
// Surat pernyataan terisi untuk dicetakkan, mis. bagi peserta yang belum mengisi lewat tautan (review klien butir 7).
const downloadStatement = () => run('statement', async () => { await participantsApi.downloadStatement(id.value, p.value.kodePeserta); return null; }, 'Surat pernyataan diunduh.');

// HRD mengunggah dokumen atas nama peserta (mis. scan surat pernyataan peserta lama); langsung terverifikasi.
const uploadDialog = ref(false);
const upload = reactive({ type: 'surat_pernyataan', file: null, saving: false, error: '' });
const documentOptions = Object.entries(documentLabels).map(([value, label]) => ({ value, label }));
function openUpload() {
  Object.assign(upload, { type: 'surat_pernyataan', file: null, saving: false, error: '' });
  uploadDialog.value = true;
}
async function saveUpload() {
  if (!upload.file) {
    upload.error = 'Pilih file yang akan diunggah.';
    return;
  }
  upload.saving = true;
  upload.error = '';
  try {
    await refresh(await participantsApi.uploadDocument(id.value, upload.type, upload.file));
    toast.success(`${documentLabels[upload.type]} diunggah dan terverifikasi.`);
    uploadDialog.value = false;
  } catch (error) {
    upload.error = error.details?.[0]?.message ?? error.message;
  } finally {
    upload.saving = false;
  }
}
const uangSakuLabel = { true: 'Membutuhkan uang saku', false: 'Tidak membutuhkan uang saku' };

const rejectDialog = ref(false);
const rej = reactive({ type: '', note: '', saving: false, error: '' });
function openReject(type) {
  Object.assign(rej, { type, note: '', saving: false, error: '' });
  rejectDialog.value = true;
}
async function saveReject() {
  rej.saving = true;
  rej.error = '';
  try {
    await refresh(await participantsApi.verifyDocument(id.value, rej.type, { status: 'ditolak', note: rej.note }));
    toast.success(`${documentLabels[rej.type]} ditolak. Kirim tautan baru agar peserta mengunggah ulang.`);
    rejectDialog.value = false;
  } catch (error) {
    rej.error = error.details?.[0]?.message ?? error.message;
  } finally {
    rej.saving = false;
  }
}

// Ubah penempatan atau tanggal PKL: alasan wajib dan tercatat di audit log.
const workDialog = ref(false);
const work = reactive({ divisionId: null, workshopId: null, tanggalMasuk: '', tanggalSelesai: '', alasan: '', saving: false, error: '', errors: {} });
const workshopOptions = computed(() => {
  const division = divisions.value.find((dv) => dv.id === work.divisionId);
  return [{ value: null, label: 'Belum ditentukan' }, ...(division?.workshops ?? []).map((w) => ({ value: w.id, label: w.name }))];
});
async function openWork() {
  if (!divisions.value.length) divisions.value = (await listDivisions().catch(() => ({ items: [] }))).items;
  Object.assign(work, {
    divisionId: p.value.divisionId, workshopId: p.value.workshopId, tanggalMasuk: p.value.tanggalMasuk, tanggalSelesai: p.value.tanggalSelesai,
    alasan: '', saving: false, error: '', errors: {},
  });
  workDialog.value = true;
}
async function saveWork() {
  work.saving = true;
  work.error = '';
  work.errors = {};
  const changes = {};
  for (const key of ['divisionId', 'workshopId', 'tanggalMasuk', 'tanggalSelesai']) if (work[key] !== p.value[key]) changes[key] = work[key];
  if (!Object.keys(changes).length) {
    work.error = 'Tidak ada yang diubah.';
    work.saving = false;
    return;
  }
  try {
    await refresh(await participantsApi.updateParticipant(id.value, { ...changes, alasan: work.alasan }));
    toast.success('Penempatan dan tanggal PKL disimpan.');
    workDialog.value = false;
  } catch (error) {
    if (error.details) work.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else work.error = error.message;
  } finally {
    work.saving = false;
  }
}

// Keterangan bebas HRD, tampil di kolom Keterangan PKL Berjalan (permintaan klien 2026-11-10). Tidak butuh alasan
// karena bukan penempatan; perubahan tetap tercatat di riwayat.
const note = reactive({ editing: false, value: '', saving: false, error: '' });
function editNote() {
  Object.assign(note, { editing: true, value: p.value.keterangan ?? '', saving: false, error: '' });
}
async function saveNote() {
  if ((note.value.trim() || null) === (p.value.keterangan ?? null)) {
    note.editing = false;
    return;
  }
  note.saving = true;
  note.error = '';
  try {
    await refresh(await participantsApi.updateParticipant(id.value, { keterangan: note.value }));
    toast.success(note.value.trim() ? 'Keterangan disimpan.' : 'Keterangan dihapus.');
    note.editing = false;
  } catch (error) {
    note.error = error.details?.[0]?.message ?? error.message;
  } finally {
    note.saving = false;
  }
}
watch(id, () => { note.editing = false; });

// Riwayat dari audit log, dibahasakan untuk dibaca HRD.
const fieldLabels = {
  tanggalMasuk: 'tanggal masuk', tanggalSelesai: 'tanggal selesai', divisionId: 'divisi', workshopId: 'workshop', tempatLahir: 'tempat lahir',
  tanggalLahir: 'tanggal lahir', alamat: 'alamat', phone: 'HP', phoneWali: 'HP wali', kodePeserta: 'kode peserta', status: 'status', dbisStatus: 'DBIS',
  keterangan: 'keterangan', nik: 'NIK', namaKtp: 'nama sesuai KTP/KK', email: 'email', nisnNim: 'NISN', noRekening: 'no rekening',
  bankName: 'bank', namaPemilikRekening: 'a.n rekening',
};
const nameOf = (field, value) => {
  if (value === null || value === undefined) return 'kosong';
  if (field === 'divisionId') return divisions.value.find((dv) => dv.id === value)?.name ?? `divisi #${value}`;
  if (field === 'workshopId') return divisions.value.flatMap((dv) => dv.workshops).find((w) => w.id === value)?.name ?? `workshop #${value}`;
  if (field === 'status' || field === 'dbisStatus') return statusLabel(value);
  if (/^tanggal/.test(field)) return formatDate(value);
  return String(value);
};
const actionLabels = { dbis: 'Status akun DBIS diubah', create: 'Peserta tercatat', data_diri: 'Peserta mengirim data diri', update: 'Data diri diubah HRD', update_penempatan: 'Penempatan atau tanggal diubah', perbantuan: 'Perbantuan disetujui', status: 'Status diubah', import: 'Diimpor dari spreadsheet PKL' };
// Perubahan ditulis "lama → baru". Nama kolom tidak ditulis ulang bila judulnya sudah menyebut (Status diubah, Status akun
// DBIS diubah), supaya riwayat di kolom kanan tetap ringkas (permintaan pengguna 2026-11-12).
const titledFields = { status: ['status'], dbis: ['dbisStatus'] };
function describe(entry) {
  // Urutan mengikuti fieldLabels, bukan urutan kunci JSON dari database (jsonb mengurutkan kuncinya sendiri).
  const fields = Object.keys(fieldLabels).filter((f) => entry.newValue && f in entry.newValue && entry.oldValue && f in entry.oldValue);
  const skipLabel = fields.length === 1 && titledFields[entry.action]?.includes(fields[0]);
  const changes = fields.map((f) => ({
    field: f, label: skipLabel ? '' : fieldLabels[f].charAt(0).toUpperCase() + fieldLabels[f].slice(1),
    from: nameOf(f, entry.oldValue[f]), to: nameOf(f, entry.newValue[f]),
  }));
  return { title: actionLabels[entry.action] ?? entry.action, changes };
}
// Riwayat panjang dilipat: empat terbaru tampil, sisanya lewat tombol, supaya kolom kanan tidak memanjang jauh melewati kolom kiri.
const HISTORY_SHOWN = 4;
const showAllHistory = ref(false);
watch(id, () => { showAllHistory.value = false; });
const visibleHistory = computed(() => (showAllHistory.value ? page.value.history : page.value.history.slice(0, HISTORY_SHOWN)));
const hiddenHistory = computed(() => Math.max(0, page.value.history.length - HISTORY_SHOWN));
watch(() => page.value.history, async (history) => {
  if (history.some((h) => h.action === 'update_penempatan') && !divisions.value.length) divisions.value = (await listDivisions({ includeInactive: 'true' }).catch(() => ({ items: [] }))).items;
});

// Surat dan tindakan lanjut (Fase 7).
const letterList = ref([]);
async function loadLetters() {
  letterList.value = (await listLetters({ participantId: id.value, limit: 50, sort: '-createdAt' }).catch(() => ({ items: [] }))).items;
}
watch(id, loadLetters, { immediate: true });

// Riwayat nurturing peserta ini (review klien butir 6).
const nurturingList = ref({ state: 'loading', items: [] });
async function loadNurturing() {
  try {
    nurturingList.value = { state: 'ready', items: (await listNurturings({ participantId: id.value, limit: 50, sort: '-createdAt' })).items };
  } catch {
    nurturingList.value = { state: 'error', items: [] };
  }
}
watch(id, loadNurturing, { immediate: true });
function nurturingSummary(n) {
  if (n.status === 'selesai') return `Hasil: ${nurturingResultLabels[n.hasil]}`;
  if (n.status === 'dijadwalkan') return `Dipanggil ${formatDate(n.tanggal)}, ${n.waktu} WIB`;
  return n.status === 'dilaporkan' ? 'Menunggu dijadwalkan' : 'Dibatalkan';
}
// Selesai, Mengundurkan Diri, dan Dikembalikan adalah status akhir: penempatan dan tanggalnya menjadi riwayat.
const ongoing = computed(() => ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'].includes(p.value.status));
const canExtend = computed(() => ongoing.value && p.value.tanggalSelesai >= today());
async function letterAction(key, fn, message) {
  actionError.value = '';
  busy.value = key;
  try {
    const result = await fn();
    await loadLetters();
    // Tanpa pesan tetap, pesan dari server dipakai (mis. surat yang emailnya ditahan saat pengiriman dimatikan).
    toast.success(message ?? result?.message);
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = '';
  }
}
const makeCertificate = () => letterAction('keterangan', () => generateLetter({ type: 'keterangan_pkl', participantId: id.value }), 'Surat keterangan dibuat sebagai draft. Setujui lalu kirim.');
const approveOne = (letter) => letterAction(`approve-${letter.id}`, () => approveLetter(letter.id), 'Surat disetujui.');
const reprintOne = (letter) => letterAction(`reprint-${letter.id}`, () => reprintLetter(letter.id), 'Surat dicetak ulang dari data terbaru.');
const sendOne = (letter) => letterAction(`send-${letter.id}`, () => sendLetter(letter.id));

const extDialog = ref(false);

// Akhiri PKL: tiga jenis pengembalian (masing-masing dengan suratnya sendiri, template klien) atau mengundurkan diri.
const END_KINDS = [
  { value: 'ditarik_instansi', label: 'Dikembalikan, ditarik instansi', note: 'Surat pengembalian karena penarikan oleh instansi.', reason: 'Alasan', hint: 'Dicatat di audit log, tidak ditulis di surat.' },
  { value: 'pelanggaran', label: 'Dikembalikan karena pelanggaran', note: 'Surat pengembalian yang menyebut jenis pelanggarannya.', reason: 'Pelanggaran', hint: 'Dicatat di audit log, tidak ditulis di surat.' },
  { value: 'dikeluarkan', label: 'Dikeluarkan dari PKL', note: 'Surat pemberhentian siswa PKL.', reason: 'Pelanggaran yang ditulis di surat', hint: 'Ditulis di kolom Kategori Pelanggaran pada surat untuk instansi.' },
  { value: 'mengundurkan_diri', label: 'Mengundurkan diri', note: 'Tanpa surat.', reason: 'Alasan', hint: 'Dicatat di audit log.' },
];
// Kategori pelanggaran (2026-11-12) menentukan kalimat surat: "pelanggaran kedisiplinan" di surat pengembalian, dan
// paragraf catatan absensi di surat pemberhentian hanya untuk kategori absensi.
const CATEGORY_KINDS = ['pelanggaran', 'dikeluarkan'];
const categoryOptions = Object.entries(nurturingCategoryLabels).map(([value, label]) => ({ value, label }));
const endDialog = ref(false);
const ending = reactive({ kind: '', kategori: '', alasan: '', saving: false, error: '', kindError: '', fieldError: '', kategoriError: '' });
const endKind = computed(() => END_KINDS.find((k) => k.value === ending.kind));
const needsCategory = computed(() => CATEGORY_KINDS.includes(ending.kind));
const categoryHint = computed(() => {
  if (ending.kind === 'pelanggaran') return ending.kategori ? `Ditulis di surat: "${violationSentence(ending.kategori)}".` : 'Menentukan jenis pelanggaran yang ditulis di surat.';
  return 'Paragraf catatan absensi di surat hanya tercetak untuk kategori Absensi.';
});
function openEnd() {
  Object.assign(ending, { kind: '', kategori: '', alasan: '', saving: false, error: '', kindError: '', fieldError: '', kategoriError: '' });
  endDialog.value = true;
}
async function saveEnd() {
  ending.error = '';
  ending.kindError = '';
  ending.fieldError = '';
  ending.kategoriError = '';
  if (!ending.kind) {
    ending.kindError = 'Pilih cara PKL berakhir.';
    return;
  }
  ending.saving = true;
  const resigned = ending.kind === 'mengundurkan_diri';
  try {
    const body = resigned ? { status: 'mengundurkan_diri', alasan: ending.alasan } : {
      status: 'dikembalikan', jenis: ending.kind, alasan: ending.alasan, ...(needsCategory.value && ending.kategori ? { kategori: ending.kategori } : {}),
    };
    await refresh(await participantsApi.endParticipation(id.value, body));
    await loadLetters();
    toast.success(resigned ? 'Peserta dicatat mengundurkan diri.' : 'PKL peserta diakhiri. Periksa suratnya lalu kirim.');
    endDialog.value = false;
  } catch (error) {
    if (error.details) {
      // Galat field kategori ditampilkan di isian Jenis pelanggaran.
      ending.kategoriError = error.details.find((d) => d.field === 'kategori')?.message ?? '';
      ending.fieldError = error.details.find((d) => d.field === 'alasan')?.message ?? (ending.kategoriError ? '' : error.details[0].message);
    }
    else ending.error = error.message;
  } finally {
    ending.saving = false;
  }
}
</script>

<template>
  <!-- Isi laci satu kolom; tiap kartu mengatur susunan dalamnya menurut lebarnya sendiri (container query). -->
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat data peserta…"
    />
    <section
      v-else-if="page.state !== 'ready'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        :kind="page.state === 'error' ? 'error' : 'empty'"
        :message="page.state === 'missing' ? 'Peserta tidak ditemukan.' : 'Data peserta tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
      >
        <BaseButton
          v-if="page.state === 'error'"
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
        <RouterLink
          v-else
          :to="{ name: route.meta.menu ?? 'peserta' }"
          :class="buttonClasses('secondary')"
        >
          Kembali ke daftar
        </RouterLink>
      </StateMessage>
    </section>

    <template v-else>
      <header class="flex flex-col gap-4">
        <div class="flex min-w-0 flex-col gap-2">
          <div class="flex flex-wrap items-center gap-3">
            <StatusChip :value="p.status" />
            <DocNumber :value="p.kodePeserta" />
          </div>
          <h2 class="text-xl font-semibold md:text-2xl">
            {{ p.nama }}
          </h2>
          <p class="text-base text-teks-lembut">
            {{ [p.school.name, p.major?.name].filter(Boolean).join(', ') }}
          </p>
          <!-- Keterangan impor sebaris (bukan kotak info) supaya kartu data tidak terdorong ke bawah. -->
          <p
            v-if="p.importedAt"
            class="text-sm text-teks-lembut"
          >
            Diimpor dari spreadsheet PKL, {{ formatDate(p.importedAt) }}. Isian kosong dilengkapi lewat Ubah data diri, atau minta peserta melengkapinya lewat Minta lengkapi data.
          </p>
        </div>
        <div class="rounded-lg border border-garis bg-permukaan px-4 py-3">
          <StageTrail
            :steps="participantSteps"
            :current="stopped ? 'menunggu_data' : p.status"
            :stopped="stopped"
            label="Tahap peserta"
          />
        </div>
      </header>


      <InlineAlert
        v-if="p.isMinor"
        tone="info"
      >
        <template v-if="p.persetujuanWaliAt">
          Peserta berusia di bawah 18 tahun. Persetujuan orang tua atau wali dinyatakan di form data diri pada {{ formatDateTime(p.persetujuanWaliAt) }}.
        </template>
        <template v-else>
          Peserta berusia di bawah 18 tahun dan belum menyatakan persetujuan orang tua atau wali. Gunakan Minta lengkapi data agar peserta mengisinya.
        </template>
      </InlineAlert>
      <!-- Pengganti tombol Tandai data lengkap (2026-11-20): status pindah sendiri begitu daftar ini kosong. -->
      <InlineAlert
        v-if="p.status === 'menunggu_data' && p.kekuranganData?.length"
        tone="info"
      >
        Peserta otomatis berstatus Data Lengkap setelah semua syarat terpenuhi. Yang masih kurang: {{ p.kekuranganData.join(', ') }}.
      </InlineAlert>
      <InlineAlert
        v-if="actionError"
        tone="bahaya"
      >
        {{ actionError }}
      </InlineAlert>

      <!-- Urutan kartu: data diri, dokumen, surat, nurturing (order-2), didahului penempatan (order-1) dan diakhiri riwayat. -->
      <div class="@container flex flex-col gap-4 lg:gap-6">
        <div class="contents">
          <section
            class="@container rounded-lg border border-garis bg-permukaan p-4 md:p-6"
            :class="dataFirst ? 'order-first' : 'order-2'"
          >
            <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 class="text-lg font-semibold">
                Data diri dan rekening
              </h3>
              <div class="flex flex-wrap gap-2">
                <BaseButton
                  v-if="ongoing"
                  variant="text"
                  compact
                  :loading="busy === 'link'"
                  loading-text="Mengirim…"
                  @click="requestLink"
                >
                  Minta lengkapi data
                </BaseButton>
                <BaseButton
                  ref="dataButton"
                  variant="secondary"
                  compact
                  @click="dataDialog = true"
                >
                  Ubah data diri
                </BaseButton>
              </div>
            </div>
            <div class="grid gap-x-8 gap-y-6 @2xl:grid-cols-2">
              <div
                v-for="g in dataGroups"
                :key="g.title"
              >
                <h4 class="mb-2 border-b border-garis pb-2 text-sm font-semibold text-teks">
                  {{ g.title }}
                </h4>
                <dl class="grid gap-x-4 gap-y-1.5 text-base @sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                  <template
                    v-for="r in g.rows"
                    :key="r.label"
                  >
                    <dt class="text-sm text-teks-lembut sm:pt-0.5">
                      {{ r.label }}
                    </dt>
                    <dd
                      v-if="r.key === 'nik' && p.nik"
                      class="flex flex-wrap items-center gap-x-3 gap-y-1 text-teks"
                    >
                      <span class="font-mono">{{ showNik ? p.nik : maskNik(p.nik) }}</span>
                      <BaseButton
                        variant="text"
                        compact
                        @click="showNik = !showNik"
                      >
                        {{ showNik ? 'Sembunyikan' : 'Tampilkan' }}
                      </BaseButton>
                    </dd>
                    <dd
                      v-else-if="r.key === 'dbis'"
                      class="flex flex-wrap items-center gap-x-3 gap-y-1 text-teks"
                    >
                      <StatusChip :value="p.dbisStatus" />
                      <BaseButton
                        v-if="['data_lengkap', 'siap_mulai', 'aktif'].includes(p.status)"
                        variant="text"
                        compact
                        :loading="busy === 'dbis'"
                        loading-text="Menyimpan…"
                        @click="toggleDbis"
                      >
                        {{ p.dbisStatus === 'aktif' ? 'Tandai belum aktif' : 'Tandai aktif' }}
                      </BaseButton>
                    </dd>
                    <dd v-else-if="r.key === 'pengajuan' && p.applicant">
                      <RouterLink
                        :to="applicantRoute(p.applicant.id, p.applicant.application?.source)"
                        class="inline-flex min-h-11 items-center font-mono text-sm text-tautan underline-offset-2 hover:underline md:min-h-0"
                      >
                        {{ p.applicant.noRegistrasiPeserta }}
                      </RouterLink>
                    </dd>
                    <dd
                      v-else
                      class="wrap-anywhere"
                      :class="r.value ? ['text-teks', r.mono && 'font-mono'] : 'text-teks-lembut'"
                    >
                      {{ r.value || r.empty || 'Belum diisi' }}
                      <span
                        v-if="r.note"
                        class="block text-sm text-teks-lembut"
                      >{{ r.note }}</span>
                    </dd>
                  </template>
                </dl>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="judul-dokumen"
            class="@container rounded-lg border border-garis bg-permukaan"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-garis px-4 py-3 md:px-6">
              <h3
                id="judul-dokumen"
                class="text-lg font-semibold"
              >
                Dokumen
              </h3>
              <div class="flex flex-wrap gap-2">
                <BaseButton
                  variant="text"
                  compact
                  :loading="busy === 'statement'"
                  loading-text="Membuat…"
                  @click="downloadStatement"
                >
                  Unduh surat pernyataan
                </BaseButton>
                <BaseButton
                  variant="secondary"
                  compact
                  @click="openUpload"
                >
                  Unggah dokumen
                </BaseButton>
              </div>
            </div>
            <p
              v-if="!p.documents.length"
              class="px-4 py-4 text-base text-teks-lembut md:px-6"
            >
              {{ p.importedAt ? 'Dokumen tidak ikut diimpor dari spreadsheet.' : 'Peserta belum mengirim data diri dan dokumen.' }}
            </p>
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="doc in p.documents"
                :key="doc.id"
                class="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6"
              >
                <div class="flex flex-col gap-1">
                  <span class="flex flex-wrap items-center gap-2">
                    <span class="font-medium text-teks">{{ documentLabels[doc.type] }}</span>
                    <StatusChip :value="doc.status" />
                  </span>
                  <button
                    type="button"
                    class="inline-flex min-h-11 items-center gap-1.5 self-start text-left text-sm text-tautan underline-offset-2 hover:underline md:min-h-0"
                    @click="files.openFile(doc.file)"
                  >
                    <AppIcon :icon="View" />
                    {{ doc.file.originalName }}
                  </button>
                  <span
                    v-if="doc.note"
                    class="text-sm text-teks-lembut"
                  >Catatan: {{ doc.note }}</span>
                </div>
                <!-- Dokumen dari form langsung terverifikasi (2026-11-20), jadi Tolak tetap ada untuknya selama PKL berjalan.
                     Verifikasi tinggal untuk dokumen lama yang masih berstatus diunggah. -->
                <div
                  v-if="ongoing && doc.status !== 'ditolak'"
                  class="flex flex-col gap-2 sm:flex-row"
                >
                  <BaseButton
                    v-if="doc.status === 'diunggah'"
                    variant="secondary"
                    compact
                    :loading="busy === `verify-${doc.type}`"
                    loading-text="Menyimpan…"
                    @click="verify(doc.type)"
                  >
                    Verifikasi
                  </BaseButton>
                  <BaseButton
                    variant="danger-soft"
                    compact
                    @click="openReject(doc.type)"
                  >
                    Tolak
                  </BaseButton>
                </div>
              </li>
            </ul>
          </section>

          <section
            aria-labelledby="judul-surat"
            class="@container order-2 rounded-lg border border-garis bg-permukaan"
          >
            <div class="flex flex-col gap-3 border-b border-garis px-4 py-3 md:px-6 @3xl:flex-row @3xl:items-center @3xl:justify-between">
              <h3
                id="judul-surat"
                class="text-lg font-semibold"
              >
                Surat dan tindakan lanjut
              </h3>
              <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <BaseButton
                  v-if="canExtend"
                  variant="secondary"
                  compact
                  @click="extDialog = true"
                >
                  Ajukan perpanjangan
                </BaseButton>
                <BaseButton
                  v-if="['aktif', 'selesai'].includes(p.status)"
                  variant="secondary"
                  compact
                  :loading="busy === 'keterangan'"
                  loading-text="Membuat…"
                  @click="makeCertificate"
                >
                  Buat surat keterangan PKL
                </BaseButton>
                <BaseButton
                  v-if="ongoing"
                  variant="danger-soft"
                  compact
                  @click="openEnd"
                >
                  Akhiri PKL
                </BaseButton>
              </div>
            </div>
            <p
              v-if="!letterList.length"
              class="px-4 py-4 text-base text-teks-lembut md:px-6"
            >
              Belum ada surat untuk peserta ini.
            </p>
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="letter in letterList"
                :key="letter.id"
                class="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6"
              >
                <div class="flex flex-col gap-1">
                  <span class="flex flex-wrap items-center gap-2">
                    <StatusChip :value="letter.status" />
                    <span class="text-sm font-medium text-teks">{{ letterTypeLabels[letter.type] }}</span>
                    <span class="font-mono text-sm text-teks-lembut">{{ letter.nomor }}</span>
                  </span>
                  <span
                    v-if="letter.deliveries.length"
                    class="text-sm text-teks-lembut"
                  >{{ letter.deliveries.filter((x) => x.status === 'sent').length }} dari {{ letter.deliveries.length }} email terkirim</span>
                </div>
                <div class="flex flex-col gap-2 sm:flex-row">
                  <BaseButton
                    variant="text"
                    compact
                    @click="files.openFile(letter.file)"
                  >
                    Lihat PDF
                  </BaseButton>
                  <BaseButton
                    v-if="letter.status === 'draft'"
                    variant="secondary"
                    compact
                    :loading="busy === `approve-${letter.id}`"
                    loading-text="Menyimpan…"
                    @click="approveOne(letter)"
                  >
                    Setujui
                  </BaseButton>
                  <BaseButton
                    v-if="letter.status === 'draft'"
                    variant="secondary"
                    compact
                    :loading="busy === `reprint-${letter.id}`"
                    loading-text="Mencetak…"
                    title="Buat ulang PDF dari data peserta, sekolah, dan identitas perusahaan saat ini"
                    @click="reprintOne(letter)"
                  >
                    Cetak ulang
                  </BaseButton>
                  <BaseButton
                    v-if="letter.status === 'disetujui'"
                    variant="secondary"
                    compact
                    :loading="busy === `send-${letter.id}`"
                    loading-text="Mengirim…"
                    @click="sendOne(letter)"
                  >
                    Kirim
                  </BaseButton>
                </div>
              </li>
            </ul>
          </section>

          <section
            aria-labelledby="judul-nurturing"
            class="@container order-2 rounded-lg border border-garis bg-permukaan"
          >
            <div class="flex flex-col gap-3 border-b border-garis px-4 py-3 md:px-6 @3xl:flex-row @3xl:items-center @3xl:justify-between">
              <h3
                id="judul-nurturing"
                class="text-lg font-semibold"
              >
                Nurturing
              </h3>
              <RouterLink
                v-if="p.status === 'aktif'"
                :to="{ name: 'nurturing', query: { lapor: p.id } }"
                :class="buttonClasses('secondary', { compact: true })"
              >
                Laporkan pelanggaran
              </RouterLink>
            </div>
            <p
              v-if="nurturingList.state === 'error'"
              class="px-4 py-4 text-base text-teks-lembut md:px-6"
            >
              Riwayat nurturing tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.
            </p>
            <p
              v-else-if="nurturingList.state === 'ready' && !nurturingList.items.length"
              class="px-4 py-4 text-base text-teks-lembut md:px-6"
            >
              Belum ada laporan nurturing untuk peserta ini.
            </p>
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="n in nurturingList.items"
                :key="n.id"
              >
                <RouterLink
                  :to="{ name: 'nurturing-detail', params: { id: n.id } }"
                  class="flex flex-col gap-1 px-4 py-3 hover:bg-permukaan-2 md:px-6"
                >
                  <span class="flex flex-wrap items-center gap-2">
                    <StatusChip :value="n.status" />
                    <span class="text-sm font-medium text-tautan">{{ nurturingCategoryLabels[n.kategori] }}</span>
                    <span class="text-sm tabular-nums text-teks-lembut">kejadian {{ formatDate(n.tanggalKejadian) }}</span>
                  </span>
                  <span class="text-sm tabular-nums text-teks-lembut">{{ nurturingSummary(n) }}</span>
                </RouterLink>
              </li>
            </ul>
          </section>
        </div>
        <div class="contents">
          <section class="order-1 flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="text-lg font-semibold">
                Penempatan dan periode
              </h3>
              <BaseButton
                v-if="ongoing"
                variant="secondary"
                compact
                @click="openWork"
              >
                Ubah penempatan atau tanggal
              </BaseButton>
            </div>
            <dl class="grid gap-x-6 gap-y-2 text-base @md:grid-cols-[10rem_1fr]">
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Penempatan
              </dt>
              <dd class="text-teks">
                {{ place }}
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Periode PKL
              </dt>
              <dd class="tabular-nums text-teks">
                {{ formatPeriod(p.tanggalMasuk, p.tanggalSelesai) }}
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                Sertifikat
              </dt>
              <dd class="text-teks">
                {{ statusLabel(p.statusSertifikat ?? 'belum_dinilai') }}
              </dd>
              <template v-if="p.penanggungJawab">
                <dt class="text-sm text-teks-lembut sm:pt-0.5">
                  PIC
                </dt>
                <dd class="text-teks">
                  {{ p.penanggungJawab }}
                </dd>
              </template>
            </dl>
            <div class="flex flex-col gap-2 border-t border-garis pt-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h4
                  id="judul-keterangan"
                  class="text-sm font-medium text-teks-lembut"
                >
                  Keterangan
                </h4>
                <BaseButton
                  v-if="!note.editing"
                  variant="text"
                  compact
                  @click="editNote"
                >
                  {{ p.keterangan ? 'Ubah keterangan' : 'Tambah keterangan' }}
                </BaseButton>
              </div>
              <p
                v-if="!note.editing"
                class="whitespace-pre-line text-base"
                :class="p.keterangan ? 'text-teks' : 'text-teks-lembut'"
              >
                {{ p.keterangan || 'Belum ada. Tampil di kolom Keterangan PKL Berjalan, mis. pindah divisi atau perbantuan.' }}
              </p>
              <form
                v-else
                class="flex flex-col gap-2"
                novalidate
                @submit.prevent="saveNote"
              >
                <TextArea
                  id="isian-keterangan"
                  v-model="note.value"
                  :rows="3"
                  maxlength="500"
                  aria-labelledby="judul-keterangan"
                  :invalid="Boolean(note.error)"
                  :described-by="note.error ? 'galat-keterangan' : undefined"
                />
                <p
                  v-if="note.error"
                  id="galat-keterangan"
                  class="text-sm text-bahaya"
                >
                  {{ note.error }}
                </p>
                <div class="flex flex-wrap justify-end gap-2">
                  <BaseButton
                    variant="text"
                    @click="note.editing = false"
                  >
                    Batal
                  </BaseButton>
                  <BaseButton
                    type="submit"
                    :loading="note.saving"
                    loading-text="Menyimpan…"
                  >
                    Simpan keterangan
                  </BaseButton>
                </div>
              </form>
            </div>
          </section>

          <section
            aria-labelledby="judul-riwayat"
            class="order-3 rounded-lg border border-garis bg-permukaan"
          >
            <h3
              id="judul-riwayat"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Riwayat perubahan
            </h3>
            <!-- Garis waktu: titik per catatan dan garis tipis yang menyambung ke catatan berikutnya. -->
            <ol
              id="daftar-riwayat"
              class="flex flex-col px-4 pt-4 md:px-6"
              :class="hiddenHistory ? 'pb-2' : 'pb-4'"
            >
              <li
                v-for="entry in visibleHistory"
                :key="entry.id"
                class="relative flex flex-col gap-0.5 pb-4 pl-5 last:pb-0 before:absolute before:top-3 before:-bottom-1.5 before:left-[3px] before:w-px before:bg-garis-kuat last:before:hidden"
              >
                <span
                  class="absolute left-0 top-1.5 size-2 rounded-full bg-teks-samar"
                  aria-hidden="true"
                />
                <span class="text-sm font-medium text-teks">{{ describe(entry).title }}</span>
                <span
                  v-for="c in describe(entry).changes"
                  :key="c.field"
                  class="text-sm tabular-nums text-teks"
                >
                  <template v-if="c.label">{{ c.label }}: </template>{{ c.from }}
                  <span aria-hidden="true">→</span><span class="sr-only">menjadi</span>
                  {{ c.to }}
                </span>
                <span
                  v-if="entry.reason"
                  class="text-sm text-teks-lembut"
                >Alasan: {{ entry.reason }}</span>
                <span class="text-xs tabular-nums text-teks-samar">{{ entry.user?.name ?? 'Peserta atau sistem' }}, {{ formatDateTime(entry.createdAt) }}</span>
              </li>
            </ol>
            <div
              v-if="hiddenHistory"
              class="border-t border-garis px-4 py-2 md:px-6"
            >
              <BaseButton
                variant="text"
                compact
                aria-controls="daftar-riwayat"
                :aria-expanded="showAllHistory ? 'true' : 'false'"
                @click="showAllHistory = !showAllHistory"
              >
                {{ showAllHistory ? 'Sembunyikan riwayat lama' : `Tampilkan ${hiddenHistory} riwayat lebih lama` }}
              </BaseButton>
            </div>
          </section>
        </div>
      </div>
    </template>

    <BaseDialog
      v-model:open="linkDialog"
      title="Tautan data diri"
    >
      <div
        v-if="linkResult"
        class="flex flex-col gap-4"
      >
        <InlineAlert :tone="linkResult.email || linkResult.whatsapp ? 'sukses' : 'warn'">
          {{ linkResult.message }}
        </InlineAlert>
        <dl
          v-if="linkResult.email || linkResult.whatsapp"
          class="grid gap-x-4 gap-y-1 text-base sm:grid-cols-[7rem_1fr]"
        >
          <template v-if="linkResult.whatsapp">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              WhatsApp
            </dt>
            <dd class="font-mono">
              +{{ linkResult.whatsapp }}
            </dd>
          </template>
          <template v-if="linkResult.email">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Email
            </dt>
            <dd class="break-all">
              {{ linkResult.email }}
            </dd>
          </template>
        </dl>
        <div class="flex flex-col gap-2">
          <label
            for="tautan-data-diri"
            class="text-sm font-medium text-teks"
          >Tautan untuk diteruskan sendiri</label>
          <div class="flex flex-col gap-2 sm:flex-row">
            <input
              id="tautan-data-diri"
              :value="linkResult.url"
              readonly
              class="min-h-11 w-full min-w-0 rounded-md border border-garis bg-permukaan-2 px-3 font-mono text-sm text-teks"
              @focus="$event.target.select()"
            >
            <BaseButton
              variant="secondary"
              @click="copyLink"
            >
              Salin tautan
            </BaseButton>
          </div>
          <p
            v-if="copyError"
            class="text-sm text-bahaya"
            role="alert"
          >
            {{ copyError }}
          </p>
          <p class="text-sm text-teks-lembut">
            Tautan sebelumnya tidak berlaku lagi. Tautan ini hanya untuk satu kali pengiriman, jadi teruskan hanya ke peserta yang bersangkutan.
          </p>
        </div>
      </div>
    </BaseDialog>

    <BaseDialog
      v-model:open="uploadDialog"
      title="Unggah dokumen peserta"
      :dirty="Boolean(upload.file)"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveUpload"
      >
        <p class="text-base text-teks">
          Dokumen yang diunggah HRD langsung terverifikasi dan menggantikan dokumen sejenis yang sudah ada.
        </p>
        <InlineAlert
          v-if="upload.error"
          tone="bahaya"
        >
          {{ upload.error }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Jenis dokumen"
        >
          <SelectInput
            :id="field.id"
            v-model="upload.type"
            :options="documentOptions"
          />
        </BaseField>
        <LocalFileField
          id="unggah-dokumen-hrd"
          v-model="upload.file"
          label="File dokumen"
        />
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="uploadDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="upload.saving"
            loading-text="Mengunggah…"
          >
            Unggah dan verifikasi
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="rejectDialog"
      :title="`Tolak ${documentLabels[rej.type] ?? 'dokumen'}`"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveReject"
      >
        <p class="text-base text-teks">
          Catatan ini tampil di formulir data diri saat peserta membuka tautan baru.
        </p>
        <BaseField
          v-slot="field"
          label="Alasan penolakan"
          :error="rej.error"
        >
          <TextArea
            :id="field.id"
            v-model="rej.note"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="rejectDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="danger"
            :loading="rej.saving"
            loading-text="Menyimpan…"
          >
            Tolak dokumen
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="workDialog"
      title="Ubah penempatan atau tanggal PKL"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveWork"
      >
        <InlineAlert
          v-if="work.error"
          tone="bahaya"
        >
          {{ work.error }}
        </InlineAlert>
        <div class="grid gap-4 md:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Divisi"
            :error="work.errors.divisionId"
          >
            <SelectInput
              :id="field.id"
              v-model="work.divisionId"
              :options="divisions.map((dv) => ({ value: dv.id, label: dv.name }))"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Workshop"
            :error="work.errors.workshopId"
          >
            <SelectInput
              :id="field.id"
              v-model="work.workshopId"
              :options="workshopOptions"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Tanggal masuk"
            :error="work.errors.tanggalMasuk"
          >
            <TextInput
              :id="field.id"
              v-model="work.tanggalMasuk"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Tanggal selesai"
            :error="work.errors.tanggalSelesai"
          >
            <TextInput
              :id="field.id"
              v-model="work.tanggalSelesai"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <BaseField
          v-slot="field"
          label="Alasan perubahan"
          hint="Wajib. Tercatat di riwayat perubahan peserta."
          :error="work.errors.alasan"
        >
          <TextArea
            :id="field.id"
            v-model="work.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="workDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="work.saving"
            loading-text="Menyimpan…"
          >
            Simpan perubahan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
    <DataDiriDialog
      v-if="p"
      v-model:open="dataDialog"
      :participant="p"
      @saved="onDataSaved"
    />
    <ExtensionDialog
      v-model:open="extDialog"
      :participant="p"
    />

    <BaseDialog
      v-model:open="endDialog"
      title="Akhiri PKL sebelum waktunya"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveEnd"
      >
        <InlineAlert
          v-if="ending.error"
          tone="bahaya"
        >
          {{ ending.error }}
        </InlineAlert>
        <fieldset
          class="flex flex-col"
          :aria-describedby="ending.kindError ? 'akhiri-galat' : undefined"
        >
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Cara PKL berakhir
          </legend>
          <label
            v-for="k in END_KINDS"
            :key="k.value"
            class="flex min-h-11 items-start gap-3 py-2 text-base text-teks"
          >
            <input
              v-model="ending.kind"
              type="radio"
              :value="k.value"
              class="mt-1 size-4 accent-tautan"
            >
            <span>{{ k.label }} <span class="block text-sm text-teks-lembut">{{ k.note }}{{ k.value === 'mengundurkan_diri' ? '' : ' Dibuat sebagai draft untuk diperiksa lalu dikirim.' }}</span></span>
          </label>
          <p
            v-if="ending.kindError"
            id="akhiri-galat"
            class="mt-1 flex items-start gap-1.5 text-sm text-bahaya"
          >
            <AppIcon
              :icon="ErrorFilled"
              class="mt-0.5"
            />
            <span>{{ ending.kindError }}</span>
          </p>
        </fieldset>
        <BaseField
          v-if="needsCategory"
          v-slot="field"
          label="Jenis pelanggaran"
          :hint="categoryHint"
          :error="ending.kategoriError"
        >
          <SelectInput
            :id="field.id"
            v-model="ending.kategori"
            :options="categoryOptions"
            placeholder="Pilih jenis pelanggaran"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          :label="endKind?.reason ?? 'Alasan'"
          :hint="endKind?.hint"
          :error="ending.fieldError"
        >
          <TextArea
            :id="field.id"
            v-model="ending.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <p class="text-sm text-teks-lembut">
          Kuota yang ditinggalkan tidak dibuka lagi otomatis. Status ini tidak bisa dibatalkan dari aplikasi.
        </p>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="endDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="danger"
            :loading="ending.saving"
            loading-text="Menyimpan…"
          >
            Akhiri PKL
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
