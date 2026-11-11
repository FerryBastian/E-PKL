import { api, apiList, withQuery } from './client';

export const listRequests = (params) => apiList(withQuery('/requests', params));
export const getRequest = (id) => api(`/requests/${id}`);
export const createRequest = (body) => api('/requests', { method: 'POST', body });
export const updateRequest = (id, body) => api(`/requests/${id}`, { method: 'PATCH', body });
export const submitRequest = (id) => api(`/requests/${id}/submit`, { method: 'POST' });
export const reviewRequest = (id, body) => api(`/requests/${id}/review`, { method: 'POST', body });
export const publishRequest = (id, body) => api(`/requests/${id}/publish`, { method: 'POST', body });
// HRD menutup pendaftaran sebelum kuota penuh; alasan wajib dan dikirim ke PIC Divisi.
export const closeRequest = (id, body) => api(`/requests/${id}/close`, { method: 'POST', body });
