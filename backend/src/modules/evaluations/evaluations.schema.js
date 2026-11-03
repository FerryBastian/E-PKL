import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const participantParams = z.object({ participantId: z.coerce.number().int().positive() });
export const STATES = ['belum_dinilai', 'menunggu_verifikasi', 'perlu_perbaikan', 'siap_diunduh'];
export const listQueryEvaluations = listQuery(['tanggalSelesai', 'nama'], 'tanggalSelesai').extend({
  status: z.enum(STATES).optional(),
  divisionId: z.coerce.number().int().positive().optional(),
});
export const submitBody = z.object({
  aspek: z.array(z.object({ nama: z.string().trim().min(1).max(60), nilai: z.coerce.number().int().min(0, { error: 'Nilai 0 sampai 100.' }).max(100, { error: 'Nilai 0 sampai 100.' }) })).min(1).max(12),
  catatan: z.string().trim().max(1000).transform((v) => v || null).nullable().optional(),
});
export const returnBody = z.object({ alasan: z.string().trim().min(5, { error: 'Tulis alasan minimal 5 karakter.' }).max(1000) });
