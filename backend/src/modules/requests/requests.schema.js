import { z } from '../../config/zod.js';
import { isDateString } from '../../utils/dates.js';
import { listQuery } from '../../utils/pagination.js';

const id = z.coerce.number().int().positive();
const date = z.string().refine(isDateString, { message: 'Tanggal tidak valid.' });
const optionalText = (max) => z.string().trim().max(max).transform((value) => value || null).nullable().optional();
const status = z.enum(['draft', 'diajukan', 'perlu_revisi', 'disetujui', 'ditolak', 'dibuka', 'terpenuhi']);

export const idParams = z.object({ id });

// `prioritas`: yang masih berjalan di atas, yang selesai atau ditolak di bawah (lihat PRIORITY di requests.repository.js).
export const listRequestsQuery = listQuery(['createdAt', 'updatedAt', 'submittedAt', 'periodeMulai', 'status', 'prioritas'], '-updatedAt').extend({
  status: status.optional(),
  jenis: z.enum(['rutin', 'tambahan']).optional(),
  divisionId: id.optional(),
});
// Per divisi (HRD/admin): urutan divisi sudah tetap (lihat service.groups), jadi `sort` diabaikan.
export const groupsRequestsQuery = listQuery(['prioritas'], 'prioritas').extend({
  status: status.optional(),
  jenis: z.enum(['rutin', 'tambahan']).optional(),
});

const fields = {
  workshopId: id.nullable().optional(),
  jumlah: z.coerce.number().int().min(1).max(500),
  jenis: z.enum(['rutin', 'tambahan']),
  // Peserta yang dicari: SMK/SMA sederajat, mahasiswa, atau keduanya (bawaan database).
  sasaran: z.enum(['sekolah', 'mahasiswa', 'semua']).optional(),
  periodeMulai: date.nullable().optional(),
  periodeSelesai: date.nullable().optional(),
  alasan: optionalText(2000),
  persyaratan: optionalText(4000),
  // Tugas selama PKL dan kompetensi yang dipelajari, satu butir per baris. Sejak 2026-11-17 tidak lagi diisi dari form
  // dan tidak wajib; tetap diterima supaya klien lama tidak ditolak, dan isi lama tidak ditampilkan.
  tugas: optionalText(4000),
  kompetensi: optionalText(4000),
  batasPendaftaran: date.nullable().optional(),
  majorIds: z.array(id).max(30).transform((ids) => [...new Set(ids)]),
  // Jurusan yang belum ada di daftar, diketik PIC di form. Spasi berlebih dirapikan; huruf besar/kecil dicocokkan di service.
  majorNames: z.array(z.string().trim().min(2).max(120).transform((name) => name.replace(/\s+/g, ' '))).max(10).optional(),
};
export const createRequestBody = z.object(fields);
export const updateRequestBody = z.object(fields).partial()
  .refine((body) => Object.keys(body).length > 0, { message: 'Tidak ada perubahan yang dikirim.' });

export const reviewBody = z.object({
  keputusan: z.enum(['disetujui', 'perlu_revisi', 'ditolak']),
  catatan: optionalText(2000),
  jumlah: z.coerce.number().int().min(1).max(500).optional(),
});
export const publishBody = z.object({ batasPendaftaran: date, persyaratan: optionalText(4000) });
export const closeBody = z.object({ alasan: z.string().trim().min(5, { message: 'Tulis alasan minimal 5 karakter.' }).max(1000) });
