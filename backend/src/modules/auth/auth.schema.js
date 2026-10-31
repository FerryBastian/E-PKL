import { z } from '../../config/zod.js';

const email = z.string().trim().toLowerCase().email().max(254);
const newPassword = z.string().min(8).max(128);

export const loginBody = z.object({ email, password: z.string().min(1).max(128) });
export const forgotPasswordBody = z.object({ email });
export const resetPasswordBody = z.object({ token: z.string().min(20).max(200), password: newPassword });

export const registerSchoolBody = z.object({
  schoolId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(120),
  email,
  phone: z.string().trim().min(8).max(20).regex(/^[0-9+\-\s]+$/, { message: 'Nomor HP hanya berisi angka.' }),
  password: newPassword,
});
export const tokenBody = z.object({ token: z.string().min(20).max(200) });
export const switchBody = z.object({ userId: z.coerce.number().int().positive() });
