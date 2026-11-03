import { z } from '../../config/zod.js';

const periode = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: 'Periode harus berformat YYYY-MM.' });
export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const periodeParams = z.object({ periode });
export const activityQuery = z.object({ bulan: periode.optional() });
export const recapQuery = z.object({
  periode: periode.optional(),
  divisionId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
