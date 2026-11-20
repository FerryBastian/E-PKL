import { formId, z } from '../../config/zod.js';
import { isDateString } from '../../utils/dates.js';

const id = formId();
export const idParams = z.object({ id });
export const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  waktu: z.enum(['mendatang', 'lewat']).optional(),
});
export const createBody = z.object({
  tanggal: z.string().refine(isDateString, { message: 'Tanggal tidak valid.' }),
  waktu: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Jam berformat HH:mm.' }),
  lokasi: z.string().trim().min(1).max(200),
  // Kontak HRD untuk peserta: nama dan nomor dipisah (2026-11-13).
  kontakNama: z.string().trim().min(1, { message: 'Isi nama kontak.' }).max(120),
  kontakNomor: z.string().trim().regex(/^\+?[0-9][0-9 ().-]{6,18}[0-9]$/, { message: 'Tulis nomor HP atau telepon, mis. 0812-3456-7890.' }),
  catatan: z.string().trim().max(1000).optional(),
});
// Ubah sesi: semua isian opsional, minimal satu. Catatan kosong menghapus catatan.
export const updateBody = createBody.extend({ catatan: z.string().trim().max(1000).optional() }).partial()
  .refine((body) => Object.keys(body).length > 0, { message: 'Isi minimal satu perubahan.' });
export const inviteBody = z.object({ participantIds: z.array(id).min(1).max(100).transform((ids) => [...new Set(ids)]) });
export const attendanceBody = z.object({
  items: z.array(z.object({ participantId: id, kehadiran: z.enum(['hadir', 'tidak_hadir']) })).min(1).max(100),
});
// Surat pernyataan ditandatangani peserta yang hadir pembekalan (2026-11-20): PNG dari kotak tanda tangan (data URL).
export const attendeeParams = z.object({ id, participantId: id });
export const statementSignatureBody = z.object({
  tandaTangan: z.string({ error: 'Bubuhkan tanda tangan dulu.' })
    .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/, { error: 'Bubuhkan tanda tangan dulu.' })
    .max(1_500_000, { error: 'Gambar tanda tangan terlalu besar.' }),
});
