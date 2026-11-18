import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';
import { toWhatsappNumber } from '../../utils/phone.js';

export const listOutboxQuery = listQuery(['createdAt', 'updatedAt', 'status', 'recipient']).extend({
  status: z.enum(['pending', 'sent', 'failed', 'ditahan']).optional(),
  channel: z.enum(['email', 'dbis', 'whatsapp']).optional(),
});

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const testEmailBody = z.object({ recipient: z.string().trim().toLowerCase().email() });
export const testWhatsappBody = z.object({
  recipient: z.string().trim().max(30).refine(toWhatsappNumber, { message: 'Nomor HP tidak valid. Contoh: 0812-3456-7890.' }).transform(toWhatsappNumber),
});
