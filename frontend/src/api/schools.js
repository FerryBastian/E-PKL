import { api, apiList, withQuery } from './client';

export const listSchools = (params) => apiList(withQuery('/schools', params));
export const getSchool = (id) => api(`/schools/${id}`);
export const createSchool = (body) => api('/schools', { method: 'POST', body });
export const updateSchool = (id, body) => api(`/schools/${id}`, { method: 'PATCH', body });
export const deleteSchool = (id) => api(`/schools/${id}`, { method: 'DELETE' });

export const listSchoolMou = (schoolId) => api(`/schools/${schoolId}/mou`);
// Akun instansi dan permintaan bergabung (2026-11-13).
export const listSchoolAccounts = (schoolId) => api(`/schools/${schoolId}/accounts`);
export const decideSchoolAccount = (schoolId, id, approve) => api(`/schools/${schoolId}/accounts/${id}/${approve ? 'approve' : 'reject'}`, { method: 'POST' });
export const createMou = (schoolId, body) => api(`/schools/${schoolId}/mou`, { method: 'POST', body });
export const updateMou = (id, body) => api(`/mou/${id}`, { method: 'PATCH', body });
export const validateMou = (id) => api(`/mou/${id}/validate`, { method: 'POST' });
export const rejectMou = (id, alasan) => api(`/mou/${id}/reject`, { method: 'POST', body: { alasan } });
export const pendingMou = (params) => apiList(withQuery('/mou/pending', params));
export const archiveMou = (id, alasan) => api(`/mou/${id}/archive`, { method: 'POST', body: { alasan } });
export const expiringMou = (days = 90) => api(withQuery('/mou/expiring', { days }));

export const listProposals = (params) => apiList(withQuery('/mou-proposals', params));
export const getProposal = (id) => api(`/mou-proposals/${id}`);
export const createProposal = (body) => api('/mou-proposals', { method: 'POST', body });
export const updateProposal = (id, body) => api(`/mou-proposals/${id}`, { method: 'PATCH', body });
export const addProposalNote = (id, catatan) => api(`/mou-proposals/${id}/notes`, { method: 'POST', body: { catatan } });
export const transitionProposal = (id, body) => api(`/mou-proposals/${id}/transition`, { method: 'POST', body });
