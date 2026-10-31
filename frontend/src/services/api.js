const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';

// JSON by default; a FormData body (file uploads) is sent as multipart, letting the browser
// set the boundary. Errors carry the API's Indonesian message plus status, code and details.
export async function api(path, options = {}) {
  const isForm = options.body instanceof FormData;
  const headers = { ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) };
  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, { credentials: 'include', ...options, headers });
  } catch {
    throw Object.assign(new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.'), { status: 0 });
  }
  if (response.status === 204) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(body?.message || 'Permintaan gagal diproses. Silakan coba lagi.');
    error.status = response.status;
    error.code = body?.error?.code;
    error.details = body?.error?.details;
    throw error;
  }
  return body.data;
}
