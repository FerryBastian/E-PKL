import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const listAuditQuery = listQuery(['createdAt', 'entity', 'action']).extend({
  entity: z.string().max(50).optional(),
  entityId: z.coerce.number().int().positive().optional(),
  userId: z.coerce.number().int().positive().optional(),
});
