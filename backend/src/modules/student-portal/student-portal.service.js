import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { toDateString } from '../../utils/dates.js';
import * as participants from '../participants/participants.repository.js';
import { sendDataLink } from '../participants/participants.service.js';
import * as repository from './student-portal.repository.js';

const placement = (division, workshop) => ({ division: division.name, workshop: workshop?.name ?? null });

// Ringkasan untuk siswa sendiri: tidak memuat catatan interviewer, data diri, atau dokumen.
function present(entry) {
  const { application, participant } = entry;
  const interview = entry.interviews[0] ?? null;
  const peserta = participant && !participant.deletedAt ? participant : null;
  return {
    id: entry.id,
    noRegistrasi: application.noRegistrasi,
    noRegistrasiPeserta: entry.noRegistrasiPeserta,
    nama: entry.nama,
    jurusan: entry.major.name,
    sekolah: application.school.name,
    jalur: application.source,
    penempatan: placement(application.request.division, application.request.workshop),
    periodeMulai: toDateString(application.request.periodeMulai),
    periodeSelesai: toDateString(application.request.periodeSelesai),
    status: entry.status,
    alasanDitolak: entry.status === 'ditolak' ? entry.rejectReason : null,
    submittedAt: application.submittedAt,
    // Tautan Zoom hanya ditampilkan selama jadwal masih berlaku.
    interview: interview && {
      scheduledAt: interview.scheduledAt, status: interview.status, zoomUrl: interview.status === 'dijadwalkan' ? interview.zoomUrl : null,
    },
    peserta: peserta && {
      kodePeserta: peserta.kodePeserta,
      status: peserta.status,
      tanggalMasuk: toDateString(peserta.tanggalMasuk),
      tanggalSelesai: toDateString(peserta.tanggalSelesai),
      penempatan: placement(peserta.division, peserta.workshop),
    },
  };
}

export async function listMine(user) {
  return (await repository.findByUser(user.id)).map(present);
}

// Email selalu email akun, supaya pengajuan berikutnya tetap tertaut ke akun yang sama.
export async function applicantProfile(user) {
  const latest = await repository.findLatestApplicant(user.id);
  return {
    nama: latest?.nama ?? user.name,
    email: user.email,
    phone: latest?.phone ?? null,
    nisnNim: latest?.nisnNim ?? null,
    schoolId: latest?.application.schoolId ?? null,
    majorId: latest?.majorId ?? null,
  };
}

// Siswa meminta ulang tautan form data diri untuk pengajuannya yang sudah diterima.
export async function requestDataLink(id, user) {
  const entry = await repository.findOwnedEntry(id, user.id);
  if (!entry) throw new AppError('Pengajuan tidak ditemukan.', 404, 'NOT_FOUND');
  const participant = entry.participant && !entry.participant.deletedAt ? await participants.findById(entry.participant.id) : null;
  if (participant?.status !== 'menunggu_data') {
    throw new AppError('Form data diri hanya tersedia setelah Anda diterima dan sebelum data diverifikasi HRD.', 409, 'INVALID_STATE');
  }
  await prisma.$transaction((tx) => sendDataLink(tx, participant, user.id));
  return { email: participant.email };
}
