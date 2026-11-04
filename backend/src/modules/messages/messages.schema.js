import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const listThreadsQuery = listQuery(['lastMessageAt'], '-lastMessageAt').extend({
  status: z.enum(['menunggu_hrd', 'ditangani']).optional(),
});
export const typingBody = z.object({ active: z.boolean() });
// Isi boleh kosong bila ada file; kewajiban salah satunya diperiksa service, karena file tidak terlihat oleh skema ini.
export const messageBody = z.object({ isi: z.string().trim().max(4000, { error: 'Pesan maksimal 4.000 karakter.' }).default('') });
