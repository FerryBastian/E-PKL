import { api, apiBlob, apiList, apiWithMessage, withQuery } from './client';

// Endpoint publik tidak butuh login dan tidak memicu refresh sesi.
const open = { skipRefresh: true };

// Perusahaan portal yang sedang dibuka (store company): lowongan, filter, dan divisi disaring ke perusahaan itu. Tanpa
// perusahaan (tab Lowongan akun instansi) semua perusahaan tampil.
let publicCompany = null;
export const setPublicCompany = (kode) => { publicCompany = kode; };
const scoped = (params = {}) => ({ ...params, perusahaan: publicCompany ?? params.perusahaan ?? undefined });

export const listQuotas = (params) => apiList(withQuery('/public/quotas', scoped(params)), open);
export const quotaFilters = () => api(withQuery('/public/quotas/filters', scoped()), open);
export const getQuota = (id) => api(`/public/quotas/${id}`, open);
export const listPublicDivisions = () => api(withQuery('/public/divisions', scoped()), open);
export const getCompany = (kode) => api(withQuery('/public/company', { perusahaan: kode }), open);
export const listPublicCompanies = () => api('/public/companies', open);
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
