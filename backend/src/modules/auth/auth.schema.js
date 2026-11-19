import { z } from '../../config/zod.js';

const email = z.string().trim().toLowerCase().min(1, { error: 'Wajib diisi.', abort: true }).email().max(254);
const newPassword = z.string().min(8).max(128);

// Email akun E-PKL, atau username karyawan DBIS (tanpa "@", sejak 2026-11-13).
const identifier = z.string().trim().toLowerCase().min(1, { message: 'Isi email atau username karyawan.' }).max(254)
  .refine((value) => !value.includes('@') || email.safeParse(value).success, { message: 'Alamat email tidak valid.' });
export const loginBody = z.object({ email: identifier, password: z.string().min(1).max(128) });
export const forgotPasswordBody = z.object({ email });
export const resetPasswordBody = z.object({ token: z.string().min(20).max(200), password: newPassword });

export const switchBody = z.object({ userId: z.coerce.number().int().positive() });
