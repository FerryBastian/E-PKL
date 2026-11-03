import { z } from '../../config/zod.js';
import { isDateString } from '../../utils/dates.js';
import { listQuery } from '../../utils/pagination.js';

const id = z.coerce.number().int().positive();
const date = z.string().refine(isDateString, { message: 'Tanggal tidak valid.' });
export const idParams = z.object({ id });
export const listChangesQuery = listQuery(['createdAt', 'tanggalMulai'], '-createdAt').extend({
  status: z.enum(['diajukan', 'disetujui_divisi', 'disetujui', 'ditolak']).optional(),
  jenis: z.enum(['rolling', 'perbantuan']).optional(),
  // Hanya usulan yang menunggu tindakan akun ini (antrean beranda).
  menunggu: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});
export const candidatesQuery = z.object({ jenis: z.enum(['rolling', 'perbantuan']), search: z.string().trim().max(100).optional() });
export const createBody = z.object({
  participantId: id,
  jenis: z.enum(['rolling', 'perbantuan']),
  toDivisionId: id.optional(),
  toWorkshopId: id.nullable().optional(),
  alasan: z.string().trim().min(5, { error: 'Tulis alasan minimal 5 karakter.' }).max(1000),
  tanggalMulai: date,
  tanggalSelesai: date.nullable().optional(),
});
export const rejectBody = z.object({ alasan: z.string().trim().min(5, { error: 'Tulis alasan minimal 5 karakter.' }).max(1000) });
