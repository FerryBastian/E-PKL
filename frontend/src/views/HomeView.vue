<script setup>
import { listApplicants } from '../api/applicants';
import { dashboardSummary } from '../api/dashboard';
import { listExtensions } from '../api/extensions';
import { listOutbox } from '../api/notifications';
import { listParticipants, participantStages } from '../api/participants';
import { listRequests } from '../api/requests';
import { expiringMou, pendingMou } from '../api/schools';
import { listEvaluations } from '../api/evaluations';
import { apiList } from '../api/client';
import { listPlacementChanges } from '../api/placement-changes';
import { listThreads } from '../api/messages';
import { listNurturings } from '../api/nurturings';
import Chat from '@carbon/icons/es/chat/20';
import ArrowsHorizontal from '@carbon/icons/es/arrows--horizontal/20';
import CalendarHeatMap from '@carbon/icons/es/calendar--heat-map/20';
import CheckmarkFilled from '@carbon/icons/es/checkmark--filled/20';
import AppIcon from '../components/AppIcon';
import StageFlow from '../components/StageFlow.vue';
import StateMessage from '../components/StateMessage.vue';
import SummaryTile from '../components/SummaryTile.vue';
import { computed, onMounted, reactive, ref } from 'vue';
import Calendar from '@carbon/icons/es/calendar/20';
import Certificate from '@carbon/icons/es/certificate/20';
import Education from '@carbon/icons/es/education/20';
import Events from '@carbon/icons/es/events/20';
import Identification from '@carbon/icons/es/identification/20';
import ListChecked from '@carbon/icons/es/list--checked/20';
import Email from '@carbon/icons/es/email/20';
import Report from '@carbon/icons/es/report/20';
import TaskApproved from '@carbon/icons/es/task--approved/20';
import UserFeedback from '@carbon/icons/es/user--feedback/20';
import QueueCard from '../components/QueueCard.vue';
import { applicantOrigin, applicantRoute } from '../lib/applicant-route';
import { messagePreview } from '../lib/chat-files';
import { formatDate, formatDateLong, formatDateTime, formatNumber } from '../lib/format';
import { nurturingCategoryLabels, requestSteps, statusLabel } from '../lib/status';
import { today } from '../lib/today';
import { useAuthStore } from '../stores/auth';

// Beranda menjawab "apa yang menunggu saya?" (DESIGN.md bagian 5). Antrean lain menyusul sesuai fase.
const auth = useAuthStore();
const isStaff = auth.hasRole('admin', 'hrd');
const isDivisi = auth.hasRole('divisi');
// PIC yang terikat workshop hanya mengurus workshop dan divisinya (aturan akses 2026-11-14), jadi teks menyebut workshop.
const unitLabel = auth.user?.workshop ? 'workshop' : 'divisi';

const requestsWith = (status, sort) => async () => {
  const { items, meta } = await listRequests({ status, limit: 5, sort });
  return { items, total: meta.total };
};
const loadExpiring = async () => {
  const items = await expiringMou(90);
  return { items, total: items.length };
};
const evaluationsWith = (status) => async () => {
  const { items, meta } = await listEvaluations({ status, limit: 5, sort: 'tanggalSelesai' });
  return { items, total: meta.total };
};
const loadWaitingChanges = async () => {
  const { items, meta } = await listPlacementChanges({ menunggu: 'true', limit: 5, sort: 'createdAt' });
  return { items, total: meta.total };
};
const changeLabel = (c) => `${c.jenis === 'rolling' ? 'Rolling' : 'Perbantuan'}: ${c.participant.nama}`;
const loadPendingValidations = async () => {
  const { items, meta } = await apiList('/attendance/pending-validations');
  return { items, total: meta.total };
};
const loadPendingMou = async () => {
  const { items, meta } = await pendingMou({ limit: 5 });
  return { items, total: meta.total };
};
const loadWaitingMessages = async () => {
  const { items, meta } = await listThreads({ status: 'menunggu_hrd', limit: 5, sort: 'lastMessageAt' });
  return { items, total: meta.total };
};
const loadFailed = async () => {
  const { items, meta } = await listOutbox({ status: 'failed', limit: 5, sort: '-updatedAt' });
  return { items, total: meta.total };
};
const applicantsWith = (status) => async () => {
  const { items, meta } = await listApplicants({ status, limit: 5, sort: 'submittedAt' });
  return { items, total: meta.total };
};
const nextInterview = (a) => a.interviews[0]?.status === 'dijadwalkan' ? a.interviews[0].scheduledAt : null;
const loadDocuments = async () => {
  const { items, meta } = await listParticipants({ dokumen: 'menunggu', limit: 5, sort: 'updatedAt' });
  return { items, total: meta.total };
};
const loadNeedOrientation = async () => {
  const { items, meta } = await listParticipants({ pembekalan: 'belum', limit: 5, sort: 'tanggalMasuk' });
  return { items, total: meta.total };
};
const extensionsWith = (status) => async () => {
  const { items, meta } = await listExtensions({ status, limit: 5, sort: 'createdAt' });
  return { items, total: meta.total };
};
// Laporan nurturing dari Divisi yang belum dijadwalkan HRD, yang terlama di atas.
const loadNurturingReports = async () => {
  const { items, meta } = await listNurturings({ status: 'dilaporkan', limit: 5, sort: 'createdAt' });
  return { items, total: meta.total };
};
const loadEndingSoon = async () => {
  const { items, meta } = await listParticipants({ selesaiDalam: 14, limit: 5, sort: 'tanggalMasuk' });
  return { items, total: meta.total };
};
const requestTitle = (r) => [r.division.name, r.workshop?.name].filter(Boolean).join(', ');

// Pita ringkasan berlatar nav. HRD/admin memakai /dashboard/summary. Divisi memakai hitungan dari daftarnya
// sendiri, jadi pembatasan datanya sama dan angkanya selalu cocok dengan daftar yang dituju. Setiap angka menaut ke daftarnya.
const overview = ref({ state: 'loading', data: null });
const loadDivisionOverview = async () => {
  const [stages, requests] = await Promise.all([participantStages(), listRequests({ limit: 1 })]);
  return { tanggal: today(), stages, requests: requests.meta.statusCounts };
};
onMounted(async () => {
  if (!isStaff && !isDivisi) return;
  try {
    overview.value = { state: 'ready', data: await (isStaff ? dashboardSummary() : loadDivisionOverview()) };
  } catch {
    overview.value = { state: 'error', data: null };
  }
});
const countOf = (rows, status) => rows.find((r) => r.status === status)?.total ?? 0;
const metrics = computed(() => {
  const d = overview.value.data;
  if (!d) return [];
  if (isDivisi) {
    const { segera_selesai: segera, berjalan, akan_masuk: akanMasuk } = d.stages;
    // Sedang PKL disorot: keadaan divisi adalah hal pertama yang ingin dilihat Divisi. Jumlah kebutuhan per tahap ada di
    // Jejak Tahap tepat di bawahnya, jadi tidak diulang sebagai tile.
    return [
      { label: 'Sedang PKL', value: segera + berjalan, hint: `Peserta yang sedang bekerja di ${unitLabel} Anda`, to: { name: 'peserta-divisi' }, focal: true },
      { label: 'Akan masuk', value: akanMasuk, hint: 'Persiapannya diurus HRD', to: { name: 'peserta-divisi', query: { tahap: 'akan_masuk' } } },
      { label: 'Selesai dalam 30 hari', value: segera, hint: 'Isi nilai akhir atau ajukan perpanjangan', to: { name: 'peserta-divisi', query: { tahap: 'segera_selesai' } } },
    ];
  }
  const masuk = countOf(d.pelamar, 'pengajuan_masuk');
  const interview = countOf(d.pelamar, 'interview');
  // Pelamar perlu diproses adalah keputusan pertama HRD setiap hari, jadi satu-satunya tile yang disorot (focal).
  // Peserta aktif tidak lagi jadi tile: angkanya ada di Jejak Tahap tepat di bawahnya.
  return [
    { label: 'Calon peserta PKL perlu diproses', value: masuk + interview, hint: `${masuk} pengajuan masuk, ${interview} interview`, to: { name: 'seleksi', query: { status: 'pengajuan_masuk' } }, focal: true },
    { label: 'Kuota tersisa', value: d.kuota.sisa, hint: `dari ${d.kuota.pengajuan} program PKL yang dibuka`, to: { name: 'kebutuhan', query: { status: 'dibuka' } } },
    { label: 'Dokumen menunggu verifikasi', value: d.dokumen.menungguVerifikasi, hint: `${d.dokumen.ditolak} ditolak, menunggu unggah ulang`, to: { name: 'peserta', query: { dokumen: 'menunggu' } } },
  ];
});

// Jejak Tahap versi hitungan: tahap pelamar lalu tahap peserta, dari ringkasan monitoring yang sama dengan pita di atas.
// Menunggu Data dan Data Lengkap hanya tampil di Data Diri PKL (PKL Berjalan hanya Siap Mulai dan Aktif).
const flowSteps = computed(() => {
  const d = overview.value.data;
  if (!d) return [];
  // Divisi: alur kebutuhan PKL yang diajukannya (draft sampai terpenuhi). Perlu Revisi adalah keadaan tahap Diajukan.
  if (isDivisi) {
    const perluRevisi = d.requests.perlu_revisi ?? 0;
    return requestSteps.map(({ key, label }) => ({
      key,
      label,
      total: d.requests[key] ?? 0,
      unit: 'kebutuhan',
      to: { name: 'kebutuhan', query: { status: key } },
      ...(key === 'diajukan' && perluRevisi ? { hint: `${perluRevisi} perlu revisi` } : {}),
    }));
  }
  if (!isStaff) return [];
  const pelamar = (key, to) => ({ key, label: statusLabel(key), total: countOf(d.pelamar, key), unit: 'calon peserta PKL', to });
  const peserta = (key, name, extra = {}) => ({ key, label: statusLabel(key), total: countOf(d.peserta, key), unit: 'peserta', to: { name, query: { status: key } }, ...extra });
  return [
    pelamar('pengajuan_masuk', { name: 'seleksi', query: { status: 'pengajuan_masuk' } }),
    pelamar('interview', { name: 'seleksi', query: { status: 'interview' } }),
    peserta('menunggu_data', 'peserta-data-diri'),
    peserta('data_lengkap', 'peserta-data-diri'),
    peserta('siap_mulai', 'peserta'),
    peserta('aktif', 'peserta', { hint: `${d.akanSelesai.total} selesai dalam ${d.akanSelesai.hari} hari` }),
  ];
});

// Antrean HRD/admin sebagai data: satu bentuk kartu dan satu bentuk baris untuk semuanya, jadi kartu bersebelahan selalu
// sama lebar, sama tinggi, dan sama susunan. `title` juga kunci hitungan. `row(item)` mengembalikan baris dua tingkat:
// `title` (nama), `detail` (keterangan), dan `accent` opsional di ujung keterangan (mis. sisa hari) dengan `accentClass`.
// `to` kosong berarti barisnya bukan tautan.
const NAME_TO = (name, params) => ({ name, params });
const STAFF_QUEUES = [
  {
    group: 'keputusan', title: 'Calon peserta PKL baru belum diproses', tone: 'warn', icon: TaskApproved, load: applicantsWith('pengajuan_masuk'),
    to: { name: 'seleksi', query: { status: 'pengajuan_masuk' } }, linkLabel: 'Buka Pendaftaran instansi', loading: 'Memuat calon peserta PKL baru…',
    row: (i) => ({ to: applicantRoute(i.id, i.application.source), title: i.nama, detail: `${applicantOrigin(i)}, diajukan ${formatDate(i.application.submittedAt)}` }),
  },
  {
    group: 'keputusan', title: 'Tahap interview', tone: 'info', icon: TaskApproved, load: applicantsWith('interview'),
    to: { name: 'seleksi', query: { status: 'interview' } }, linkLabel: 'Buka Pendaftaran instansi', loading: 'Memuat calon peserta PKL tahap interview…',
    row: (i) => ({
      to: applicantRoute(i.id, i.application.source),
      title: i.nama,
      detail: `${applicantOrigin(i)}, `,
      accent: nextInterview(i) ? `interview ${formatDateTime(nextInterview(i))}` : 'menunggu keputusan',
      accentClass: nextInterview(i) ? 'tabular-nums' : 'font-medium text-warn',
    }),
  },
  {
    group: 'keputusan', title: 'Pengajuan kebutuhan menunggu review', tone: 'warn', icon: ListChecked, load: requestsWith('diajukan', 'submittedAt'),
    to: { name: 'kebutuhan', query: { status: 'diajukan' } }, loading: 'Memuat pengajuan yang menunggu review…',
    row: (i) => ({ to: NAME_TO('kebutuhan-detail', { id: i.id }), title: requestTitle(i), detail: `${i.jumlah} peserta, `, accent: i.nomor, accentClass: 'font-mono' }),
  },
  {
    group: 'keputusan', title: 'Disetujui, program PKL belum dibuka', tone: 'info', icon: ListChecked, load: requestsWith('disetujui', 'updatedAt'),
    to: { name: 'kebutuhan', query: { status: 'disetujui' } }, loading: 'Memuat pengajuan yang sudah disetujui…',
    row: (i) => ({ to: NAME_TO('kebutuhan-detail', { id: i.id }), title: requestTitle(i), detail: `${i.jumlah} peserta, mulai ${formatDate(i.periodeMulai)}` }),
  },
  {
    group: 'tenggat', title: 'MOU berakhir dalam 90 hari', tone: 'warn', icon: Education, load: loadExpiring,
    to: { name: 'sekolah', query: { mou: 'akan_berakhir' } }, linkLabel: 'Buka di Sekolah dan MOU', loading: 'Memuat MOU yang akan berakhir…',
    // 30 hari ke bawah ditandai warn, selebihnya netral.
    row: (i) => ({
      to: NAME_TO('sekolah-detail', { id: i.school.id }),
      title: i.school.name,
      detail: `Berakhir ${formatDate(i.tanggalBerakhir)}, `,
      accent: `${i.sisaHari} hari lagi`,
      accentClass: i.sisaHari <= 30 ? 'font-semibold text-warn' : '',
    }),
  },
  {
    group: 'tenggat', title: 'Rekap absensi belum divalidasi', tone: 'warn', icon: CalendarHeatMap, load: loadPendingValidations,
    to: { name: 'absensi' }, linkLabel: 'Buka Rekap absensi', loading: 'Memuat periode rekap absensi…',
    row: (i) => ({ to: { name: 'absensi', query: { periode: i.periode } }, title: `Cut-off ${formatDate(i.dari)} sampai ${formatDate(i.sampai)}`, detail: `${i.peserta} peserta` }),
  },
  {
    group: 'tenggat', title: 'Perpanjangan menunggu persetujuan HRD', tone: 'warn', icon: Calendar, load: extensionsWith('disetujui_divisi'),
    to: { name: 'perpanjangan' }, linkLabel: 'Buka Perpanjangan', loading: 'Memuat pengajuan perpanjangan…',
    row: (i) => ({ to: { name: 'perpanjangan' }, title: i.participant.nama, detail: `${i.participant.division.name}, sampai ${formatDate(i.tanggalSelesaiBaru)}` }),
  },
  {
    // Kegagalan kirim: kartu yang sama, hanya berbingkai merah dan dibatasi 3 baris supaya tingginya wajar.
    group: 'tindak', title: 'Pesan keluar gagal', tone: 'bahaya', icon: Email, load: loadFailed, alert: true, maxRows: 3,
    to: { name: 'pesan-keluar', query: { status: 'failed' } }, linkLabel: 'Buka di Pesan keluar', loading: 'Memuat pesan keluar yang gagal…',
    row: (i) => ({ title: i.subject, detail: `${i.recipient}, dicoba ${formatDateTime(i.updatedAt)}` }),
  },
  {
    group: 'tindak', title: 'Dokumen peserta menunggu verifikasi', tone: 'warn', icon: Identification, load: loadDocuments,
    to: { name: 'peserta', query: { dokumen: 'menunggu' } }, linkLabel: 'Buka di PKL Berjalan', loading: 'Memuat dokumen yang menunggu verifikasi…',
    row: (i) => ({ to: NAME_TO('peserta-detail', { id: i.id }), title: i.nama, detail: `${i.school.name}, ${i.documents.filter((x) => x.status === 'diunggah').length} dokumen baru` }),
  },
  {
    group: 'tindak', title: 'Data lengkap, belum diundang pembekalan', tone: 'warn', icon: Events, load: loadNeedOrientation,
    to: { name: 'pembekalan' }, linkLabel: 'Buka Pembekalan', loading: 'Memuat peserta yang menunggu pembekalan…',
    row: (i) => ({ to: NAME_TO('peserta-detail', { id: i.id }), title: i.nama, detail: `${i.school.name}, mulai PKL ${formatDate(i.tanggalMasuk)}` }),
  },
  {
    group: 'tindak', title: 'Nilai akhir menunggu verifikasi', tone: 'warn', icon: Certificate, load: evaluationsWith('menunggu_verifikasi'),
    to: { name: 'penilaian', query: { status: 'menunggu_verifikasi' } }, linkLabel: 'Buka Penilaian', loading: 'Memuat nilai yang menunggu verifikasi…',
    row: (i) => ({ to: NAME_TO('penilaian-detail', { participantId: i.id }), title: i.nama, detail: `${i.division.name}, nilai ${i.evaluation.nilaiAkhir}, selesai ${formatDate(i.tanggalSelesai)}` }),
  },
  {
    group: 'tindak', title: 'MOU dari instansi menunggu validasi', tone: 'warn', icon: Education, load: loadPendingMou,
    to: { name: 'sekolah', query: { mou: 'tidak_aktif' } }, linkLabel: 'Buka Sekolah dan MOU', loading: 'Memuat MOU yang menunggu validasi…',
    row: (i) => ({ to: NAME_TO('sekolah-detail', { id: i.school.id }), title: i.school.name, detail: `Diunggah ${formatDate(i.createdAt)}` }),
  },
  {
    group: 'tindak', title: 'Pesan instansi menunggu balasan', tone: 'warn', icon: Chat, load: loadWaitingMessages,
    to: { name: 'pesan-instansi', query: { status: 'menunggu_hrd' } }, linkLabel: 'Buka Pesan instansi', loading: 'Memuat pesan instansi…',
    row: (i) => ({ to: NAME_TO('pesan-instansi-detail', { id: i.id }), title: i.school.name, detail: `${formatDateTime(i.lastMessageAt)}: ${i.pesanTerakhir ? messagePreview(i.pesanTerakhir) : ''}` }),
  },
  {
    group: 'tindak', title: 'Rolling dan perbantuan menunggu HRD', tone: 'warn', icon: ArrowsHorizontal, load: loadWaitingChanges,
    to: { name: 'rolling', query: { status: 'disetujui_divisi' } }, linkLabel: 'Buka Rolling dan perbantuan', loading: 'Memuat usulan rolling dan perbantuan…',
    row: (i) => ({ to: NAME_TO('rolling-detail', { id: i.id }), title: changeLabel(i), detail: `${i.fromDivision.name} ke ${i.toDivision.name}` }),
  },
  {
    group: 'tindak', title: 'Laporan nurturing menunggu dijadwalkan', tone: 'warn', icon: UserFeedback, load: loadNurturingReports,
    to: { name: 'nurturing', query: { status: 'dilaporkan' } }, linkLabel: 'Buka Nurturing', loading: 'Memuat laporan nurturing…',
    row: (i) => ({ to: NAME_TO('nurturing-detail', { id: i.id }), title: `${i.participant.nama}, ${i.participant.division.name}`, detail: `${nurturingCategoryLabels[i.kategori]}, dilaporkan ${formatDate(i.createdAt)}` }),
  },
];
// Antrean Divisi dengan bentuk dan aturan yang sama: tujuh antrean dalam tiga kelompok (persetujuan, tenggat, perbaikan).
const DIVISI_QUEUES = [
  {
    group: 'keputusan', title: 'Perpanjangan menunggu persetujuan Anda', tone: 'warn', icon: Calendar, load: extensionsWith('diajukan'),
    to: { name: 'perpanjangan' }, linkLabel: 'Buka Perpanjangan', loading: 'Memuat pengajuan perpanjangan…',
    row: (i) => ({ to: { name: 'perpanjangan' }, title: i.participant.nama, detail: `${i.participant.division.name}, sampai ${formatDate(i.tanggalSelesaiBaru)}` }),
  },
  {
    group: 'keputusan', title: 'Rolling dan perbantuan menunggu persetujuan Anda', tone: 'warn', icon: ArrowsHorizontal, load: loadWaitingChanges,
    to: { name: 'rolling', query: { status: 'diajukan' } }, linkLabel: 'Buka Rolling dan perbantuan', loading: 'Memuat usulan rolling dan perbantuan…',
    row: (i) => ({ to: NAME_TO('rolling-detail', { id: i.id }), title: changeLabel(i), detail: `${i.fromDivision.name} ke ${i.toDivision.name}` }),
  },
  {
    group: 'tenggat', title: 'Peserta selesai dalam 14 hari', tone: 'info', icon: Report, load: loadEndingSoon,
    to: { name: 'peserta-divisi' }, linkLabel: 'Buka Peserta divisi', loading: 'Memuat peserta yang akan selesai…',
    row: (i) => ({ to: NAME_TO('peserta-divisi-detail', { id: i.id }), title: i.nama, detail: `${i.school.name}, selesai ${formatDate(i.tanggalSelesai)}` }),
  },
  {
    group: 'tenggat', title: 'Peserta menunggu nilai akhir', tone: 'warn', icon: Certificate, load: evaluationsWith('belum_dinilai'),
    to: { name: 'penilaian', query: { status: 'belum_dinilai' } }, linkLabel: 'Buka Penilaian', loading: 'Memuat peserta yang menunggu nilai…',
    row: (i) => ({ to: NAME_TO('penilaian-detail', { participantId: i.id }), title: i.nama, detail: `${i.school.name}, selesai ${formatDate(i.tanggalSelesai)}` }),
  },
  {
    group: 'perbaikan', title: 'Nilai perlu diperbaiki', tone: 'bahaya', icon: Certificate, load: evaluationsWith('perlu_perbaikan'),
    to: { name: 'penilaian', query: { status: 'perlu_perbaikan' } }, linkLabel: 'Buka Penilaian', loading: 'Memuat nilai yang perlu diperbaiki…',
    row: (i) => ({ to: NAME_TO('penilaian-detail', { participantId: i.id }), title: i.nama, detail: `Catatan HRD: ${i.evaluation.reviewNote}` }),
  },
  {
    group: 'perbaikan', title: 'Pengajuan perlu revisi', tone: 'warn', icon: ListChecked, load: requestsWith('perlu_revisi', '-updatedAt'),
    to: { name: 'kebutuhan', query: { status: 'perlu_revisi' } }, loading: 'Memuat pengajuan yang perlu direvisi…',
    row: (i) => ({ to: NAME_TO('kebutuhan-detail', { id: i.id }), title: `${i.nomor}, ${i.jumlah} peserta`, detail: `Catatan HRD: ${i.reviewNote}` }),
  },
  {
    group: 'perbaikan', title: 'Draft belum diajukan', tone: 'netral', icon: ListChecked, load: requestsWith('draft', '-updatedAt'),
    to: { name: 'kebutuhan', query: { status: 'draft' } }, loading: 'Memuat draft pengajuan…',
    row: (i) => ({ to: NAME_TO('kebutuhan-detail', { id: i.id }), title: requestTitle(i), detail: `${i.jumlah} peserta, diubah ${formatDate(i.updatedAt)}` }),
  },
];
// Kelompok menurut apa yang dikerjakan pengguna: memutuskan, mengejar tenggat, lalu menindaklanjuti atau memperbaiki. Judul
// kelompok hanya tampil bila ada antrean berisi di dalamnya (atau yang gagal dimuat, supaya tombol Coba lagi tetap terjangkau).
const STAFF_GROUPS = [
  { id: 'keputusan', title: 'Perlu diputuskan' },
  { id: 'tenggat', title: 'Mendekati tenggat' },
  { id: 'tindak', title: 'Menunggu tindak lanjut' },
];
const DIVISI_GROUPS = [
  { id: 'keputusan', title: 'Perlu persetujuan Anda' },
  { id: 'tenggat', title: 'Mendekati tenggat' },
  { id: 'perbaikan', title: 'Perlu diperbaiki atau dilengkapi' },
];
const QUEUES = isStaff ? STAFF_QUEUES : isDivisi ? DIVISI_QUEUES : [];
const GROUPS = isStaff ? STAFF_GROUPS : DIVISI_GROUPS;
const queuesIn = (group) => QUEUES.filter((q) => q.group === group);
// Pertanyaan yang dijawab Jejak Tahap: HRD melihat pelamar dan peserta, Divisi melihat kebutuhan yang diajukannya.
const FLOW = isDivisi
  ? { title: `Di tahap mana kebutuhan PKL ${unitLabel} Anda sekarang?`, label: 'Jumlah kebutuhan per tahap' }
  : { title: 'Di tahap mana calon peserta PKL dan peserta sekarang?', label: 'Jumlah orang per tahap' };

// Beranda hanya berisi antrean yang ada isinya (antrean kosong tidak dirender). Daftar baru ditampilkan setelah semua
// antrean selesai dimuat atau gagal, supaya kartu tidak muncul lalu hilang. Jumlahnya mengikuti daftar antrean peran.
const queueCount = QUEUES.length;
const totals = reactive({});
const failed = reactive({});
const onLoaded = (key, total) => { totals[key] = total; };
const onFailed = (key) => { failed[key] = true; };
const allDone = computed(() => Object.keys(totals).length + Object.keys(failed).length >= queueCount);
const nothingWaiting = computed(() => allDone.value && !Object.keys(failed).length && Object.values(totals).every((n) => !n));
const summary = computed(() => {
  const values = Object.values(totals);
  if (!queueCount || !allDone.value) return '';
  const waiting = values.reduce((sum, n) => sum + n, 0);
  // Bila tidak ada yang menunggu, kartu "Semua beres" yang menjelaskannya; kalimatnya tidak diulang.
  if (!waiting) return '';
  return `Ada ${formatNumber(waiting)} hal yang perlu Anda tangani di ${values.filter(Boolean).length} antrean di bawah.`;
});
const groupTotal = (group) => queuesIn(group).reduce((sum, q) => sum + (totals[q.title] ?? 0), 0);
const groupVisible = (group) => queuesIn(group).some((q) => totals[q.title] > 0 || failed[q.title]);

// Bentuk baris tunggal untuk semua antrean HRD: nama tebal di atas, keterangan di bawah.
const rowLink = 'flex flex-col gap-0.5 px-4 py-4 hover:bg-permukaan-2 md:px-6';
const rowStatic = 'flex flex-col gap-0.5 px-4 py-4 md:px-6';
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <section
      v-if="isStaff || isDivisi"
      class="on-nav rounded-lg bg-nav p-5 text-nav-teks max-md:p-4 md:p-7"
      aria-labelledby="judul-ringkasan"
    >
      <div class="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p
            v-if="overview.data"
            class="text-sm text-nav-lembut"
          >
            {{ formatDateLong(overview.data.tanggal) }}{{ auth.user.division ? `, Divisi ${auth.user.division.name}` : '' }}{{ auth.user.workshop ? `, ${auth.user.workshop.name}` : '' }}
          </p>
          <h2
            id="judul-ringkasan"
            class="text-2xl font-semibold text-white"
          >
            Halo, {{ auth.user.name }}
          </h2>
        </div>
        <div class="flex flex-col gap-1 lg:items-end">
          <p
            class="max-w-xl text-sm text-nav-lembut lg:text-right"
            aria-live="polite"
          >
            {{ allDone ? summary : 'Memuat antrean…' }}
          </p>
          <!-- Monitoring (keadaan keseluruhan) hanya untuk HRD dan admin; Divisi tidak punya halamannya. -->
          <RouterLink
            v-if="isStaff"
            data-monitoring
            :to="{ name: 'monitoring' }"
            class="inline-flex min-h-11 items-center text-sm font-semibold text-white underline-offset-4 hover:underline"
          >
            Lihat keadaan keseluruhan di Monitoring
          </RouterLink>
        </div>
      </div>
      <p
        v-if="overview.state === 'error'"
        class="mt-5 text-sm text-nav-lembut"
      >
        Ringkasan angka tidak dapat dimuat. Antrean di bawah tetap bisa dipakai.
      </p>
      <ul
        v-else
        class="mt-6 grid grid-cols-2 gap-3 max-md:mt-4 max-md:gap-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
      >
        <li
          v-for="m in metrics"
          :key="m.label"
          :class="m.focal ? 'col-span-2 xl:col-span-1' : ''"
        >
          <!-- Tile focal berlatar terang di tengah panel gelap: satu-satunya aksen di pita ini (SummaryTile). -->
          <SummaryTile
            :to="m.to"
            :label="m.label"
            :value="m.value"
            :hint="m.hint"
            :focal="m.focal === true"
          />
        </li>
        <li
          v-if="overview.state === 'loading'"
          class="text-sm text-nav-lembut"
        >
          Memuat ringkasan…
        </li>
      </ul>
    </section>

    <!-- Jejak Tahap versi hitungan. Judulnya adalah pertanyaan yang dijawabnya; gagal dimuat cukup ditulis di pita atas. -->
    <section
      v-if="(isStaff || isDivisi) && overview.state !== 'error'"
      class="rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      aria-labelledby="judul-alur"
    >
      <h2
        id="judul-alur"
        class="text-lg font-semibold text-teks"
      >
        {{ FLOW.title }}
      </h2>
      <StateMessage
        v-if="overview.state === 'loading'"
        kind="loading"
        message="Memuat posisi tahap…"
      />
      <StageFlow
        v-else
        class="mt-5"
        :steps="flowSteps"
        :label="FLOW.label"
      />
    </section>

    <StateMessage
      v-if="queueCount && !allDone"
      kind="loading"
      message="Memuat antrean…"
    />
    <section
      v-if="nothingWaiting"
      class="flex items-start gap-4 rounded-lg border border-garis bg-sukses-latar px-5 py-5 md:px-6"
      aria-label="Antrean"
    >
      <span
        class="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-permukaan text-sukses"
        aria-hidden="true"
      >
        <AppIcon :icon="CheckmarkFilled" />
      </span>
      <div class="flex flex-col gap-1">
        <h2 class="text-lg font-semibold text-teks">
          Semua beres
        </h2>
        <p class="text-base text-teks-lembut">
          Tidak ada yang menunggu tindakan Anda. Antrean baru muncul di sini begitu ada yang perlu ditangani.
        </p>
      </div>
    </section>

    <!-- HRD/admin: tiga kelompok, masing-masing satu grid dua kolom setara mulai 1280px. Semua kartu satu bentuk dan sebaris
         sama tinggi. Semua kartu tetap terpasang (v-show pada kelompok) supaya tetap memuat datanya; yang kosong menghilang. -->
    <div
      v-if="queueCount"
      v-show="allDone"
      class="flex flex-col gap-6 lg:gap-8"
    >
      <section
        v-for="g in GROUPS"
        v-show="groupVisible(g.id)"
        :key="g.id"
        :aria-labelledby="`judul-${g.id}`"
        class="flex flex-col gap-4"
      >
        <div class="flex items-baseline gap-3">
          <h2
            :id="`judul-${g.id}`"
            class="text-xl font-bold text-teks"
          >
            {{ g.title }}
          </h2>
          <span
            v-if="groupTotal(g.id)"
            class="text-sm tabular-nums text-teks-lembut"
          >{{ formatNumber(groupTotal(g.id)) }} hal</span>
        </div>
        <!-- Kartu ganjil yang sendirian di baris terakhir melebar penuh, supaya tidak menyisakan sel kosong di sampingnya.
             Kartu antrean kosong tidak dirender, jadi hitungan anak elemennya selalu sesuai yang tampil. -->
        <div class="grid gap-4 lg:gap-6 xl:grid-cols-2 xl:[&>:last-child:nth-child(odd)]:col-span-2">
          <QueueCard
            v-for="q in queuesIn(g.id)"
            :key="q.title"
            :title="q.title"
            :tone="q.tone"
            :icon="q.icon"
            :load="q.load"
            :to="q.to"
            :link-label="q.linkLabel"
            :loading-message="q.loading"
            :alert="q.alert === true"
            :max-rows="q.maxRows ?? 0"
            @loaded="onLoaded(q.title, $event)"
            @failed="onFailed(q.title)"
          >
            <template #item="{ item }">
              <template
                v-for="r in [q.row(item)]"
                :key="r.title"
              >
                <RouterLink
                  v-if="r.to"
                  :to="r.to"
                  :class="rowLink"
                >
                  <span class="text-base font-semibold text-tautan">{{ r.title }}</span>
                  <span class="line-clamp-2 text-sm text-teks-lembut wrap-anywhere">{{ r.detail }}<span
                    v-if="r.accent"
                    :class="r.accentClass"
                  >{{ r.accent }}</span></span>
                </RouterLink>
                <div
                  v-else
                  :class="rowStatic"
                >
                  <span class="text-base font-semibold text-teks">{{ r.title }}</span>
                  <span class="line-clamp-2 text-sm text-teks-lembut wrap-anywhere">{{ r.detail }}</span>
                </div>
              </template>
            </template>
          </QueueCard>
        </div>
      </section>
    </div>
  </div>
</template>
