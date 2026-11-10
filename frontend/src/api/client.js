const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let accessToken = null;
let refreshSession = null;

export const setAccessToken = (token) => { accessToken = token; };
// Perusahaan aktif pilihan superadmin (docs/multi-perusahaan.md), dikirim sebagai header X-Company. HRD dan Divisi tidak
// memakainya karena perusahaannya ditentukan akunnya.
let companyKode = null;
export const setCompanyHeader = (kode) => { companyKode = kode; };
// Dipasang oleh store auth: dipanggil sekali saat API membalas 401, mengembalikan true jika sesi berhasil diperbarui.
export const setRefreshHandler = (handler) => { refreshSession = handler; };

export function withQuery(path, params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

// Body objek dikirim sebagai JSON; FormData (unggah file) dikirim multipart dan boundary-nya diatur browser.
// Error membawa pesan dari API beserta status, code, dan details per field.
async function request(path, options = {}, canRetry = true) {
  const { skipRefresh, raw, ...fetchOptions } = options;
  const isForm = fetchOptions.body instanceof FormData;
  const headers = {
    ...(isForm || fetchOptions.body === undefined ? {} : { 'Content-Type': 'application/json' }),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(companyKode ? { 'X-Company': companyKode } : {}),
    ...(fetchOptions.headers || {}),
  };
  const body = isForm || typeof fetchOptions.body === 'string' || fetchOptions.body === undefined
    ? fetchOptions.body
    : JSON.stringify(fetchOptions.body);
  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, { credentials: 'include', ...fetchOptions, headers, body });
  } catch {
    throw Object.assign(new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.'), { status: 0 });
  }
  if (response.status === 401 && canRetry && !skipRefresh && refreshSession && await refreshSession()) {
    return request(path, options, false);
  }
  if (raw && response.ok) return response;
  if (response.status === 204) return null;
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(json?.message || 'Permintaan gagal diproses. Silakan coba lagi.');
    error.status = response.status;
    error.code = json?.error?.code;
    error.details = json?.error?.details;
    throw error;
  }
  return json;
}

export async function api(path, options) {
  const json = await request(path, options);
  return json?.data ?? null;
}

export async function apiWithMessage(path, options) {
  const json = await request(path, options);
  return { data: json?.data ?? null, message: json?.message };
}

export async function apiList(path, options) {
  const json = await request(path, options);
  return { items: json.data, meta: json.meta };
}

// Stream SSE: Response dikembalikan apa adanya supaya body-nya bisa dibaca bertahap.
export const apiStream = (path, signal) => request(path, { raw: true, signal });

// Unduhan file terproteksi butuh header Authorization, jadi tidak bisa lewat tautan <a href> biasa.
export async function apiBlob(path, options = {}) {
  const response = await request(path, { ...options, raw: true });
  return response.blob();
}
