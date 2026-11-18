import { z } from '../../config/zod.js';
import { isDateString } from '../../utils/dates.js';
import { listQuery } from '../../utils/pagination.js';

const id = z.coerce.number().int().positive();
const date = z.string().refine(isDateString, { message: 'Tanggal tidak valid.' });

export const idParams = z.object({ id });
const listFilters = {
  status: z.enum(['pengajuan_masuk', 'interview', 'diterima', 'ditolak']).optional(),
  requestId: id.optional(),
  divisionId: id.optional(),
  schoolId: id.optional(),
  majorId: id.optional(),
  periode: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Periode berformat YYYY-MM.' }).optional(),
  // Asal pendaftaran (2026-11-17): `sekolah` = didaftarkan instansi, `siswa` = mahasiswa mendaftar sendiri.
  source: z.enum(['sekolah', 'siswa']).optional(),
};
// `prioritas`: yang masih diproses di atas, yang sudah diputuskan di bawah (lihat PRIORITY di applicants.repository.js).
export const listApplicantsQuery = listQuery(['submittedAt', 'nama', 'status', 'createdAt', 'prioritas'], 'submittedAt').extend(listFilters);
// Urutan kelompok sudah tetap (lihat service.groups), jadi `sort` diabaikan.
export const groupsQuery = listQuery(['submittedAt'], 'submittedAt').extend(listFilters);
export const scheduleBody = z.object({
  scheduledAt: z.string().datetime({ offset: true, message: 'Tanggal dan jam tidak valid.' }),
  zoomUrl: z.string().trim().url({ message: 'Masukkan tautan Zoom lengkap, diawali https://.' }).max(500)
    .refine((value) => value.startsWith('https://'), { message: 'Masukkan tautan Zoom lengkap, diawali https://.' }),
  catatan: z.string().trim().max(1000).optional(),
});
export const attendanceBody = z.object({ status: z.enum(['hadir', 'tidak_hadir']), catatan: z.string().trim().max(1000).optional() });
export const acceptBody = z.object({
  divisionId: id,
  workshopId: id.nullable().optional(),
  tanggalMasuk: date,
  tanggalSelesai: date,
});
export const rejectBody = z.object({ alasan: z.string().trim().min(1).max(1000) });
const bulkIds = z.array(id).min(1, { message: 'Pilih minimal satu calon peserta PKL.' }).max(100, { message: 'Maksimal 100 calon peserta PKL sekali proses.' })
  .refine((ids) => new Set(ids).size === ids.length, { message: 'Ada calon peserta PKL yang terpilih dua kali.' });
export const bulkScheduleBody = scheduleBody.extend({ ids: bulkIds });
export const bulkRejectBody = rejectBody.extend({ ids: bulkIds });
