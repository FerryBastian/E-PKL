import { formDate, formId, formNumber, z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';
import { STAGES } from './requests.repository.js';

const id = formId();
const date = formDate();
const optionalText = (max) => z.string().trim().max(max).transform((value) => value || null).nullable().optional();
const status = z.enum(['draft', 'diajukan', 'perlu_revisi', 'disetujui', 'ditolak', 'dibuka', 'terpenuhi']);

export const idParams = z.object({ id });

// `tahap`: urutan kerja HRD di tiap tab (lihat STAGE_ORDER). `prioritas`: yang masih berjalan di atas, yang selesai atau ditolak di bawah (lihat PRIORITY di requests.repository.js).
export const listRequestsQuery = listQuery(['createdAt', 'updatedAt', 'submittedAt', 'periodeMulai', 'status', 'prioritas', 'tahap'], '-updatedAt').extend({
  status: status.optional(),
  // Tab halaman HRD (2026-12-29): kelompok status menurut siapa yang harus bertindak. `status` mempersempitnya.
  tahap: z.enum(Object.keys(STAGES)).optional(),
  jenis: z.enum(['rutin', 'tambahan']).optional(),
  divisionId: id.optional(),
  // Nama workshop: satu area tercatat sebagai workshop terpisah di tiap divisi (sama dengan filter daftar peserta).
  area: z.string().trim().min(1).max(100).optional(),
});
// Per divisi (HRD/admin): urutan divisi sudah tetap (lihat service.groups), jadi `sort` diabaikan.
export const groupsRequestsQuery = listQuery(['prioritas'], 'prioritas').extend({
  status: status.optional(),
  jenis: z.enum(['rutin', 'tambahan']).optional(),
});

const fields = {
  workshopId: id.nullable().optional(),
  jumlah: formNumber((n) => n.int().min(1).max(500), 'Isi jumlah peserta.'),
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
  keputusan: z.enum(['disetujui', 'ditolak']),
  catatan: optionalText(2000),
  jumlah: formNumber((n) => n.int().min(1).max(500), 'Isi jumlah peserta.').optional(),
});
export const publishBody = z.object({ batasPendaftaran: date, persyaratan: optionalText(4000) });
export const closeBody = z.object({ alasan: z.string().trim().min(5, { message: 'Tulis alasan minimal 5 karakter.' }).max(1000) });
