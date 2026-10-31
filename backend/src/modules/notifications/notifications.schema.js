import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const listOutboxQuery = listQuery(['createdAt', 'updatedAt', 'status', 'recipient']).extend({
  status: z.enum(['pending', 'sent', 'failed']).optional(),
  channel: z.enum(['email', 'dbis']).optional(),
});

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const testEmailBody = z.object({ recipient: z.string().trim().toLowerCase().email() });
