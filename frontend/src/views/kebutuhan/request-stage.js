import { formatDate } from '../../lib/format';
import { today } from '../../lib/today';

// Tab halaman Kebutuhan PKL untuk HRD (permintaan pengguna 2026-12-29): status dikelompokkan menurut siapa yang harus
// bertindak. Kunci dan isinya sama dengan STAGES di backend (requests.repository.js).
export const STAGES = [
  { value: 'aksi', label: 'Perlu tindakan', statuses: ['diajukan', 'disetujui'], empty: 'Tidak ada kebutuhan yang menunggu keputusan Anda.' },
  { value: 'dibuka', label: 'Program dibuka', statuses: ['dibuka'], empty: 'Belum ada program PKL yang sedang dibuka.' },
  { value: 'divisi', label: 'Masih di Divisi', statuses: ['perlu_revisi', 'draft'], empty: 'Tidak ada kebutuhan yang sedang disiapkan Divisi.' },
  { value: 'selesai', label: 'Selesai', statuses: ['terpenuhi', 'ditolak'], empty: 'Belum ada kebutuhan yang terpenuhi atau ditolak.' },
];

// Tautan lama dari Beranda dan Monitoring hanya membawa `?status=`; tabnya diturunkan dari status itu.
export const stageOf = ({ stage, status }) => STAGES.find((s) => s.value === stage) ?? STAGES.find((s) => s.statuses.includes(status)) ?? STAGES[0];

const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
export const daysLate = (r, now = today()) => (r.pendaftaranDitutup ? daysBetween(r.batasPendaftaran, now) : 0);

// Kuota yang sudah terisi hanya berarti setelah program dibuka.
export const isOpened = (r) => ['dibuka', 'terpenuhi'].includes(r.status);

// Kalimat keadaan di bawah chip status; `warn` untuk yang sudah terlambat.
export function situation(r) {
  switch (r.status) {
    case 'diajukan': return { text: r.submittedAt ? `Masuk ${formatDate(r.submittedAt)}` : 'Menunggu keputusan HRD' };
    case 'disetujui': return { text: 'Belum tampil di portal' };
    case 'dibuka': {
      const late = daysLate(r);
      const more = r.pelamarMenunggu ? `${r.pelamarMenunggu} calon peserta diproses` : '';
      if (late) return { text: `Batas daftar lewat ${late} hari`, warn: true, more };
      return { text: r.batasPendaftaran ? `Daftar sampai ${formatDate(r.batasPendaftaran)}` : 'Tampil di portal', more };
    }
    case 'perlu_revisi': return { text: 'Menunggu perbaikan Divisi' };
    case 'draft': return { text: 'Belum diajukan' };
    case 'terpenuhi': return { text: r.closedAt ? 'Ditutup HRD sebelum penuh' : 'Kuota penuh' };
    default: return { text: 'Alasan ada di detail' };
  }
}

export const nextAction = (r) => ({ diajukan: 'Tinjau', disetujui: 'Buka program' })[r.status] ?? '';
