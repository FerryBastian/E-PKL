import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

// Enkripsi kolom data sensitif (nomor rekening) dengan AES-256-GCM. Format: "v1:<iv>:<tag>:<data>" (base64url).
// Kunci diturunkan dari DATA_ENCRYPTION_KEY; mengganti kunci membuat data lama tidak bisa dibaca.
const key = createHash('sha256').update(env.dataEncryptionKey).digest();

export function encrypt(plain) {
  if (plain === null || plain === undefined || plain === '') return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join(':');
}

export function decrypt(value) {
  if (!value) return null;
  const [version, iv, tag, data] = value.split(':');
  if (version !== 'v1') throw new Error('Unknown encryption format');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
}

export const maskTail = (value) => (value ? `•••• ${value.slice(-4)}` : null);
