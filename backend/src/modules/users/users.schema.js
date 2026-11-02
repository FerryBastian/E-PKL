import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const role = z.enum(['admin', 'hrd', 'divisi', 'sekolah']);
// Akun siswa dibuat otomatis dari pendaftaran (instruksi bagian 4), jadi hanya bisa difilter, tidak dibuat dari sini.
const listRole = z.enum([...role.options, 'siswa']);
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
  schoolId: optionalId,
});
export const updateUserBody = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  role: role.optional(),
  divisionId: optionalId,
  schoolId: optionalId,
  isActive: z.boolean().optional(),
}).refine((body) => Object.keys(body).length > 0, { message: 'Tidak ada perubahan yang dikirim.' });

export const rejectBody = z.object({ alasan: z.string().trim().min(1).max(1000) });
