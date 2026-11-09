import { readFile } from 'node:fs/promises';
import { env } from '../../config/env.js';

// Klien API GOWA (folder gowa/, docs/openapi.yaml di repo itu). Kegagalan dilempar sebagai Error berisi alasan dari GOWA,
// supaya tercatat di Pesan keluar dan masuk coba ulang outbox.
const TIMEOUT_MS = 30_000;

const toJid = (number) => `${number}@s.whatsapp.net`;

function headers() {
  const { username, password, deviceId } = env.whatsapp;
  return {
    ...(username ? { Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` } : {}),
    ...(deviceId ? { 'X-Device-Id': deviceId } : {}),
  };
}

async function post(path, options) {
  const response = await fetch(`${env.whatsapp.baseUrl}${path}`, { method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS), ...options }).catch((error) => {
    throw new Error(`GOWA tidak bisa dihubungi (${error.cause?.code ?? error.message}). Periksa apakah layanannya berjalan.`);
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.code !== 'SUCCESS') throw new Error(`GOWA ${response.status}: ${result.message ?? 'jawaban tidak dikenal'}`);
  return result;
}

export const sendText = ({ number, message }) => post('/send/message', {
  headers: { ...headers(), 'Content-Type': 'application/json' },
  body: JSON.stringify({ phone: toJid(number), message }),
});

export async function sendFile({ number, caption, file }) {
  const form = new FormData();
  form.append('phone', toJid(number));
  form.append('caption', caption);
  form.append('file', new Blob([await readFile(file.path)], { type: file.contentType }), file.filename);
  return post('/send/file', { headers: headers(), body: form });
}
