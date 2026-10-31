import { z } from '../../config/zod.js';
import { isDateString } from '../../utils/dates.js';
import { listQuery } from '../../utils/pagination.js';

const date = z.string().refine(isDateString, { message: 'Tanggal tidak valid.' });

export const listAuditQuery = listQuery(['createdAt', 'entity', 'action']).extend({
  entity: z.string().max(50).optional(),
  entityId: z.coerce.number().int().positive().optional(),
  userId: z.coerce.number().int().positive().optional(),
  from: date.optional(),
  to: date.optional(),
}).refine((q) => !q.from || !q.to || q.from <= q.to, { message: 'Tanggal akhir harus sama dengan atau setelah tanggal awal.', path: ['to'] });
