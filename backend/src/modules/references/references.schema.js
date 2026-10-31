import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const name = z.string().trim().min(1).max(120);
const flag = z.enum(['true', 'false']).transform((value) => value === 'true');

export const idParams = z.object({ id: z.coerce.number().int().positive() });

export const listReferenceQuery = listQuery(['name', 'createdAt'], 'name').extend({ includeInactive: flag.optional() });
export const listWorkshopQuery = listReferenceQuery.extend({ divisionId: z.coerce.number().int().positive().optional() });

export const createNamed = z.object({ name });
export const createWorkshop = z.object({ divisionId: z.coerce.number().int().positive(), name });
export const updateNamed = z.object({ name: name.optional(), isActive: z.boolean().optional() })
  .refine((body) => Object.keys(body).length > 0, { message: 'Tidak ada perubahan yang dikirim.' });
