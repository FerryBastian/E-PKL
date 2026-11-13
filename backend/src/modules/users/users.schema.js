import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';
import { toWhatsappNumber } from '../../utils/phone.js';

const role = z.enum(['admin', 'hrd', 'divisi']);
// Akun pemohon dibuat lewat login Google atau otomatis dari pendaftaran (instruksi bagian 4), jadi hanya bisa difilter,
// tidak dibuat dari sini.
const listRole = z.enum([...role.options, 'pemohon', 'mahasiswa']);
const optionalId = z.coerce.number().int().positive().nullable().optional();
// Nomor HP dipakai untuk pemberitahuan WhatsApp. Isian kosong berarti akun tanpa nomor.
const phone = z.string().trim().max(30).nullable().optional()
  .transform((value) => (value === '' ? null : value))
  .refine((value) => !value || toWhatsappNumber(value), { message: 'Nomor HP tidak valid. Contoh: 0812-3456-7890.' });

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const listUsersQuery = listQuery(['name', 'email', 'role', 'createdAt', 'lastLoginAt'], 'name').extend({
  role: listRole.optional(),
  isActive: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
});
export const createUserBody = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  phone,
  role,
  divisionId: optionalId,
  workshopId: optionalId,
});
export const updateUserBody = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone,
  role: role.optional(),
  divisionId: optionalId,
  workshopId: optionalId,
  isActive: z.boolean().optional(),
  // Akun karyawan DBIS: kembali mengikuti pemetaan jabatan setelah rolenya diatur manual (2026-11-13).
  ikutiJabatan: z.literal(true).optional(),
}).refine((body) => Object.keys(body).length > 0, { message: 'Tidak ada perubahan yang dikirim.' });
