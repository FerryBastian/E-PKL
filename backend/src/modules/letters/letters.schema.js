import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const listLettersQuery = listQuery(['createdAt', 'tanggal', 'nomor'], '-createdAt').extend({
  type: z.enum(['permohonan', 'balasan', 'pengembalian', 'keterangan_pkl', 'perpanjangan']).optional(),
  status: z.enum(['draft', 'diperiksa', 'disetujui', 'terkirim']).optional(),
  participantId: z.coerce.number().int().positive().optional(),
});
export const generateBody = z.discriminatedUnion('type', [
  z.object({ type: z.literal('permohonan'), schoolId: z.coerce.number().int().positive(), requestId: z.coerce.number().int().positive() }),
  z.object({ type: z.literal('keterangan_pkl'), participantId: z.coerce.number().int().positive() }),
]);
