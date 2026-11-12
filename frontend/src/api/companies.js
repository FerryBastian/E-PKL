import { api } from './client';

// Identitas perusahaan aktif (docs/multi-perusahaan.md): kop surat, sertifikat, dan portal publik.
export const getActiveCompany = () => api('/companies/active');
export const updateActiveCompany = (body) => api('/companies/active', { method: 'PATCH', body });
export const updateNumberFormats = (body) => api('/companies/active/number-formats', { method: 'PUT', body });

// Gambar identitas perusahaan aktif (PNG atau JPG): `logo`, `cap`, `tanda_tangan` (sertifikat), `kop`, serta
// `tanda_tangan_surat` dan `cap_surat` (blok tanda tangan surat).
export function uploadCompanyImage(jenis, file) {
  const form = new FormData();
  form.append('file', file);
  return api(`/companies/active/images/${jenis}`, { method: 'PUT', body: form });
}
export const removeCompanyImage = (jenis) => api(`/companies/active/images/${jenis}`, { method: 'DELETE' });
