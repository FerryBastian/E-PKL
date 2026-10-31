import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const listLettersQuery = listQuery(['createdAt', 'tanggal', 'nomor'], '-createdAt').extend({
  type: z.enum(['permohonan', 'balasan', 'pengembalian', 'keterangan_pkl', 'perpanjangan']).optional(),
});
