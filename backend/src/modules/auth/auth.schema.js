import { z } from '../../config/zod.js';

const email = z.string().trim().toLowerCase().email().max(254);
const newPassword = z.string().min(8).max(128);

export const loginBody = z.object({ email, password: z.string().min(1).max(128) });
export const forgotPasswordBody = z.object({ email });
export const resetPasswordBody = z.object({ token: z.string().min(20).max(200), password: newPassword });

export const switchBody = z.object({ userId: z.coerce.number().int().positive() });
