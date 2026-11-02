import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const role = z.enum(['admin', 'hrd', 'divisi']);
// Akun pemohon dibuat lewat login Google atau otomatis dari pendaftaran (instruksi bagian 4), jadi hanya bisa difilter,
// tidak dibuat dari sini.
const listRole = z.enum([...role.options, 'pemohon']);
const optionalId = z.coerce.number().int().positive().nullable().optional();

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const listUsersQuery = listQuery(['name', 'email', 'role', 'createdAt', 'lastLoginAt'], 'name').extend({
  role: listRole.optional(),
  isActive: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
});
export const createUserBody = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  role,
  divisionId: optionalId,
  workshopId: optionalId,
});
export const updateUserBody = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  role: role.optional(),
  divisionId: optionalId,
  workshopId: optionalId,
  isActive: z.boolean().optional(),
}).refine((body) => Object.keys(body).length > 0, { message: 'Tidak ada perubahan yang dikirim.' });
