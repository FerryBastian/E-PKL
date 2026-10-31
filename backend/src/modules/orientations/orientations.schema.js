import { z } from '../../config/zod.js';
import { isDateString } from '../../utils/dates.js';

const id = z.coerce.number().int().positive();
export const idParams = z.object({ id });
export const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  waktu: z.enum(['mendatang', 'lewat']).optional(),
});
export const createBody = z.object({
  tanggal: z.string().refine(isDateString, { message: 'Tanggal tidak valid.' }),
  waktu: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Jam berformat HH:mm.' }),
  lokasi: z.string().trim().min(1).max(200),
  kontakHrd: z.string().trim().min(1).max(200),
  catatan: z.string().trim().max(1000).optional(),
});
export const inviteBody = z.object({ participantIds: z.array(id).min(1).max(100).transform((ids) => [...new Set(ids)]) });
export const attendanceBody = z.object({
  items: z.array(z.object({ participantId: id, kehadiran: z.enum(['hadir', 'tidak_hadir']) })).min(1).max(100),
});
