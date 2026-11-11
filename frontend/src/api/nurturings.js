import { api, apiList, withQuery } from './client';

// Nurturing: laporan pelanggaran oleh Divisi atau HRD, pemanggilan siswa, dan hasilnya.
export const listNurturings = (params) => apiList(withQuery('/nurturings', params));
export const nurturingCandidates = (search) => api(withQuery('/nurturings/candidates', { search }));
export const getNurturing = (id) => api(`/nurturings/${id}`);
export const reportNurturing = (body) => api('/nurturings', { method: 'POST', body });
export const updateNurturing = (id, body) => api(`/nurturings/${id}`, { method: 'PATCH', body });
export const scheduleNurturing = (id, body) => api(`/nurturings/${id}/schedule`, { method: 'POST', body });
export const completeNurturing = (id, body) => api(`/nurturings/${id}/complete`, { method: 'POST', body });
export const cancelNurturing = (id, alasan) => api(`/nurturings/${id}/cancel`, { method: 'POST', body: { alasan } });
