import { z } from '../../config/zod.js';
import { isDateString } from '../../utils/dates.js';
import { listQuery } from '../../utils/pagination.js';

const id = z.coerce.number().int().positive();
const date = z.string().refine(isDateString, { message: 'Tanggal tidak valid.' });
export const idParams = z.object({ id });
export const listNurturingQuery = listQuery(['createdAt', 'tanggal'], '-createdAt').extend({
  status: z.enum(['dilaporkan', 'dijadwalkan', 'selesai', 'dibatalkan']).optional(),
  participantId: id.optional(),
});
export const candidatesQuery = z.object({ search: z.string().trim().max(100).optional() });
export const createBody = z.object({
  participantId: id,
  kategori: z.enum(['absensi', 'kedisiplinan', 'sikap_etika', 'k3', 'lainnya'], { error: 'Pilih kategori pelanggaran.' }),
  tanggalKejadian: date,
  kronologi: z.string().trim().min(10, { error: 'Tulis kronologi minimal 10 karakter.' }).max(2000),
});
// Ubah isi laporan (2026-11-11): isian sama dengan laporan baru, tanpa peserta.
export const updateBody = createBody.omit({ participantId: true });
export const scheduleBody = z.object({
  tanggal: date,
  waktu: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Jam berformat HH:mm.' }),
  lokasi: z.string().trim().min(1, { error: 'Isi tempat nurturing.' }).max(200),
  kontakHrd: z.string().trim().min(1, { error: 'Isi kontak HRD.' }).max(200),
});
export const completeBody = z.object({
  hasil: z.enum(['pembinaan', 'sp1', 'sp2', 'sp3', 'dikembalikan'], { error: 'Pilih hasil nurturing.' }),
  catatan: z.string().trim().min(5, { error: 'Tulis catatan hasil minimal 5 karakter.' }).max(2000),
});
export const cancelBody = z.object({ alasan: z.string().trim().min(5, { error: 'Tulis alasan minimal 5 karakter.' }).max(1000) });
