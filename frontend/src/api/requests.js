import { api, apiList, withQuery } from './client';

export const listRequests = (params) => apiList(withQuery('/requests', params));
// Per divisi untuk HRD/admin: satu baris per divisi dengan jumlah kuota per status; kuotanya lewat listRequests + divisionId.
export const listRequestGroups = (params) => apiList(withQuery('/requests/groups', params));
export const getRequest =(id) => api(`/requests/${id}`);
export const createRequest = (body) => api('/requests', { method: 'POST', body });
export const updateRequest = (id, body) => api(`/requests/${id}`, { method: 'PATCH', body });
// Draft yang belum pernah diajukan bisa dihapus (audit 2026-11-19).
export const deleteRequest = (id) => api(`/requests/${id}`, { method: 'DELETE' });
export const submitRequest = (id) => api(`/requests/${id}/submit`, { method: 'POST' });
export const reviewRequest = (id, body) => api(`/requests/${id}/review`, { method: 'POST', body });
export const publishRequest = (id, body) => api(`/requests/${id}/publish`, { method: 'POST', body });
// HRD menutup pendaftaran sebelum kuota penuh; alasan wajib dan dikirim ke PIC Divisi.
export const closeRequest = (id, body) => api(`/requests/${id}/close`, { method: 'POST', body });
// HRD mendaftarkan satu pelamar di program yang sudah ditutup; kuota ditambah satu (persetujuan klien 2026-11-20).
export const addApplicantByHrd = (id, body) => api(`/requests/${id}/pelamar`, { method: 'POST', body });
