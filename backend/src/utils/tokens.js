import { createHash, randomBytes } from 'node:crypto';

// Token tautan dan refresh token hanya disimpan sebagai hash; nilai aslinya hanya ada di email/cookie.
export const generateToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
