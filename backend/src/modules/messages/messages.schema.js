import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const listThreadsQuery = listQuery(['lastMessageAt'], '-lastMessageAt').extend({
  status: z.enum(['menunggu_hrd', 'ditangani']).optional(),
});
export const messageBody = z.object({ isi: z.string().trim().min(1, { error: 'Tulis pesan dulu.' }).max(4000, { error: 'Pesan maksimal 4.000 karakter.' }) });
