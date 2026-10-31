import { z } from '../../config/zod.js';

export const keyParams = z.object({ key: z.string().regex(/^[a-z_]+$/) });
// Bentuk nilai diperiksa per kunci di service, memakai skema dari settings-definitions.
export const updateBody = z.object({ value: z.any().refine((value) => value !== undefined, { message: 'Wajib diisi.' }) });
