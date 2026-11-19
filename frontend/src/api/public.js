import { api, apiBlob, apiList, apiWithMessage, withQuery } from './client';
import { saveBlob } from './files';

// Endpoint publik tidak butuh login dan tidak memicu refresh sesi.
const open = { skipRefresh: true };

// Lowongan, filter, dan divisi memuat semua perusahaan; ?perusahaan= menyaring ke satu perusahaan (docs/multi-perusahaan.md).
export const listQuotas = (params) => apiList(withQuery('/public/quotas', params), open);
export const quotaFilters = () => api('/public/quotas/filters', open);
export const getQuota = (id) => api(`/public/quotas/${id}`, open);
export const listPublicDivisions = () => api('/public/divisions', open);
export const getCompany = (kode) => api(withQuery('/public/company', { perusahaan: kode }), open);
export const listPublicCompanies = (sasaran) => api(withQuery('/public/companies', { sasaran }), open);
// Kontak HRD setiap perusahaan untuk kaki halaman publik (2026-11-16): [{ kode, nama, namaSingkat, email, phone }], hanya
// perusahaan yang sudah mengisi kontak.
export const getHrdContacts = () => api('/public/contact', open);
export const publicSchools = () => api('/public/schools', open);
export const publicUploadRules = () => api('/public/upload-rules', open);
export const statusByToken = (token) => api(`/public/status/${encodeURIComponent(token)}`, open);
// Tautan unduh langsung (tanpa login); berkas dikirim sebagai lampiran oleh server.
export const getCertificate = (token) => apiBlob(`/public/status/${encodeURIComponent(token)}/certificate`);

export function applyAsStudent(fields, surat) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value ?? '');
  if (surat) form.append('surat', surat);
  return apiWithMessage('/public/applications', { method: 'POST', body: form, ...open });
}

export const getDataForm = (token) => api(`/public/participant-form/${encodeURIComponent(token)}`, open);
export function submitDataForm(token, fields, documents) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value ?? '');
  for (const [type, file] of Object.entries(documents)) if (file) form.append(type, file);
  return apiWithMessage(`/public/participant-form/${encodeURIComponent(token)}`, { method: 'POST', body: form, ...open });
}

// Surat pernyataan PKL terisi dari isian form yang sedang diketik (belum dikirim), untuk dicetak dan ditandatangani.
export async function downloadStatementDraft(token, fields) {
  const blob = await apiBlob(`/public/participant-form/${encodeURIComponent(token)}/surat-pernyataan`, { method: 'POST', body: fields, ...open });
  saveBlob(blob, 'Surat-pernyataan-PKL.pdf');
}
