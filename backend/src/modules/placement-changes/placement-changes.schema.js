import { formDate, formId, z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const id = formId();
const date = formDate();
export const idParams = z.object({ id });
export const listChangesQuery = listQuery(['createdAt', 'tanggalMulai'], '-createdAt').extend({
  status: z.enum(['diajukan', 'disetujui_divisi', 'disetujui', 'ditolak']).optional(),
  jenis: z.enum(['rolling', 'perbantuan']).optional(),
  // Hanya usulan yang menunggu tindakan akun ini (antrean beranda).
  menunggu: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});
export const candidatesQuery = z.object({ jenis: z.enum(['rolling', 'perbantuan']), search: z.string().trim().max(100).optional() });
export const createBody = z.object({
  participantId: formId('Pilih peserta.'),
  jenis: z.enum(['rolling', 'perbantuan']),
  toDivisionId: formId('Pilih divisi tujuan.').optional(),
  toWorkshopId: id.nullable().optional(),
  alasan: z.string().trim().min(5, { error: 'Tulis alasan minimal 5 karakter.' }).max(1000),
  tanggalMulai: date,
  tanggalSelesai: date.nullable().optional(),
});
export const rejectBody = z.object({ alasan: z.string().trim().min(5, { error: 'Tulis alasan minimal 5 karakter.' }).max(1000) });
