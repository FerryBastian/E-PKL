import { api, apiList, apiWithMessage, withQuery } from './client';

// Endpoint publik tidak butuh login dan tidak memicu refresh sesi.
const open = { skipRefresh: true };

export const listQuotas = (params) => apiList(withQuery('/public/quotas', params), open);
export const quotaFilters = () => api('/public/quotas/filters', open);
export const getQuota = (id) => api(`/public/quotas/${id}`, open);
export const listPublicDivisions = () => api('/public/divisions', open);
export const getCompany = () => api('/public/company', open);
export const publicSchools = () => api('/public/schools', open);
export const publicUploadRules = () => api('/public/upload-rules', open);
export const statusByToken = (token) => api(`/public/status/${encodeURIComponent(token)}`, open);
// Tautan unduh langsung (tanpa login); berkas dikirim sebagai lampiran oleh server.
export const certificateUrl = (token) => `${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/public/status/${encodeURIComponent(token)}/certificate`;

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
