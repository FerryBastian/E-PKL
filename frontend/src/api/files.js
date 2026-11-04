import { api, apiBlob } from './client';

export const uploadRules = () => api('/settings/upload-rules');

export function uploadFile(file, category) {
  const form = new FormData();
  form.append('category', category);
  form.append('file', file);
  return api('/files', { method: 'POST', body: form });
}

// Alamat sementara untuk menampilkan file di halaman, karena file hanya bisa dibuka dengan header login.
export const fileObjectUrl = async (id) => URL.createObjectURL(await apiBlob(`/files/${id}`));

export async function downloadFile(id, filename) {
  const blob = await apiBlob(`/files/${id}`);
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
