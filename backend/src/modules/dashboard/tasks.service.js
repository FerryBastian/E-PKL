import * as applicants from '../applications/applicants.service.js';
import * as applicantSchema from '../applications/applicants.schema.js';
import * as attendance from '../attendance/attendance.service.js';
import * as evaluations from '../evaluations/evaluations.service.js';
import * as evaluationSchema from '../evaluations/evaluations.schema.js';
import * as institutions from '../institutions/institutions.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as notificationSchema from '../notifications/notifications.schema.js';
import * as nurturings from '../nurturings/nurturings.service.js';
import * as nurturingSchema from '../nurturings/nurturings.schema.js';
import * as extensions from '../participants/extensions.service.js';
import * as participants from '../participants/participants.service.js';
import * as participantSchema from '../participants/participants.schema.js';
import * as changes from '../placement-changes/placement-changes.service.js';
import * as anomalies from '../placement-changes/anomalies.service.js';
import * as changeSchema from '../placement-changes/placement-changes.schema.js';
import * as requests from '../requests/requests.service.js';
import * as requestSchema from '../requests/requests.schema.js';
import * as mou from '../schools/mou.service.js';
import * as schoolSchema from '../schools/schools.schema.js';

// Jumlah tugas tertunda per menu untuk penanda di sidebar (permintaan pengguna 2026-11-19). Setiap angka memakai fungsi
// daftar dan filter yang sama dengan antrean Beranda, jadi angkanya selalu cocok dengan daftar yang dituju dan pembatasan
// data per peran (perusahaan, unit Divisi) ikut berlaku. Kuncinya nama rute menu di frontend. Yang hanya informasi
// (peserta segera selesai, MOU berakhir dalam 90 hari) tidak dihitung, karena angkanya akan menyala terus.

const total = async (load) => (await load()).meta.total;
const one = (schema, query) => schema.parse({ ...query, limit: 1 });

async function staff(user) {
  const [kebutuhan, perpanjangan] = await Promise.all([
    requests.list(one(requestSchema.listRequestsQuery, {}), user),
    extensions.list(one(participantSchema.extensionListQuery, { status: 'disetujui_divisi' }), user),
  ]);
  const pelamar = (source) => applicants.list(one(applicantSchema.listApplicantsQuery, { source }))
    .then(({ meta }) => (meta.statusCounts.pengajuan_masuk ?? 0) + (meta.statusCounts.interview ?? 0));
  const [seleksi, mandiri, dokumen, pembekalan, nilai, rolling, nurturing, mouMenunggu, absensi, gagal] = await Promise.all([
    pelamar('sekolah'),
    pelamar('siswa'),
    total(() => participants.list(one(participantSchema.listParticipantsQuery, { dokumen: 'menunggu' }), user)),
    total(() => participants.list(one(participantSchema.listParticipantsQuery, { pembekalan: 'belum' }), user)),
    total(() => evaluations.list(one(evaluationSchema.listQueryEvaluations, { status: 'menunggu_verifikasi' }), user)),
    // Usulan yang menunggu HRD ditambah temuan penempatan tidak sesuai absensi yang masih terbuka (2026-11-20).
    Promise.all([
      total(() => changes.list(one(changeSchema.listChangesQuery, { menunggu: 'true' }), user)),
      total(() => anomalies.list(one(changeSchema.anomalyListQuery, {}))),
    ]).then(([a, b]) => a + b),
    total(() => nurturings.list(one(nurturingSchema.listNurturingQuery, { status: 'dilaporkan' }), user)),
    total(() => mou.listPending(one(schoolSchema.pendingMouQuery, {}))),
    attendance.pendingValidations(user).then((r) => r.total),
    total(() => notifications.list(one(notificationSchema.listOutboxQuery, { status: 'failed' }))),
  ]);
  const counts = kebutuhan.meta.statusCounts;
  return {
    kebutuhan: (counts.diajukan ?? 0) + (counts.disetujui ?? 0),
    seleksi,
    'seleksi-mandiri': mandiri,
    peserta: dokumen,
    pembekalan,
    absensi,
    penilaian: nilai,
    rolling,
    perpanjangan: perpanjangan.meta.total,
    nurturing,
    sekolah: mouMenunggu,
    'pesan-keluar': gagal,
  };
}

async function divisi(user) {
  const [kebutuhan, nilai, perpanjangan, rolling] = await Promise.all([
    requests.list(one(requestSchema.listRequestsQuery, {}), user),
    evaluations.list(one(evaluationSchema.listQueryEvaluations, {}), user),
    total(() => extensions.list(one(participantSchema.extensionListQuery, { status: 'diajukan' }), user)),
    total(() => changes.list(one(changeSchema.listChangesQuery, { menunggu: 'true' }), user)),
  ]);
  const req = kebutuhan.meta.statusCounts;
  const eva = nilai.meta.statusCounts;
  return {
    kebutuhan: (req.perlu_revisi ?? 0) + (req.draft ?? 0),
    penilaian: (eva.belum_dinilai ?? 0) + (eva.perlu_perbaikan ?? 0),
    perpanjangan,
    rolling,
  };
}

// Akun instansi: permintaan bergabung dari rekan yang menunggu keputusannya. Akun yang masih menunggu tidak memutuskan.
async function instansi(user) {
  if (!user.schoolId) return {};
  const accounts = await institutions.listMyAccounts(user);
  return { 'identitas-instansi': accounts.filter((a) => a.menunggu).length };
}

export async function tasks(user) {
  if (['admin', 'hrd'].includes(user.role)) return staff(user);
  if (user.role === 'divisi') return divisi(user);
  if (user.role === 'pemohon') return instansi(user);
  return {};
}
