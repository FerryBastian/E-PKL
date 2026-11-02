import { env } from '../../config/env.js';
import { AppError } from '../../utils/app-error.js';

// Masuk dengan Google (OpenID Connect, authorization code flow) untuk siswa dan sekolah.
// Kode ditukar di server dengan client secret, jadi secret tidak pernah sampai ke browser.
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export const googleEnabled = () => Boolean(env.google.clientId && env.google.clientSecret);
// Harus sama persis dengan "Authorized redirect URIs" di Google Cloud Console.
export const redirectUri = () => `${env.appBaseUrl}/api/v1/auth/google/callback`;

export function authorizationUrl(state, nonce) {
  const params = new URLSearchParams({
    client_id: env.google.clientId,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    prompt: 'select_account',
  });
  return `${AUTH_URL}?${params}`;
}

const failed = () => new AppError('Masuk dengan Google gagal. Coba lagi.', 400, 'GOOGLE_FAILED');

export async function fetchIdentity(code, nonce) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: env.google.clientId, client_secret: env.google.clientSecret, redirect_uri: redirectUri(), grant_type: 'authorization_code',
    }),
  });
  if (!response.ok) throw failed();
  const { id_token: idToken } = await response.json();
  if (typeof idToken !== 'string' || idToken.split('.').length !== 3) throw failed();

  // ID token diterima langsung dari endpoint token Google lewat TLS dengan client secret, sehingga tanda tangannya
  // boleh tidak diperiksa ulang (OpenID Connect Core 3.1.3.7). Klaim penerbit, audiens, masa berlaku, dan nonce tetap diperiksa.
  let claims;
  try {
    claims = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString('utf8'));
  } catch {
    throw failed();
  }
  const valid = ISSUERS.includes(claims.iss)
    && claims.aud === env.google.clientId
    && Number(claims.exp) * 1000 > Date.now()
    && claims.nonce === nonce
    && claims.email_verified === true
    && typeof claims.email === 'string';
  if (!valid) throw failed();
  const email = claims.email.trim().toLowerCase();
  return { email, name: (typeof claims.name === 'string' && claims.name.trim()) || email };
}
