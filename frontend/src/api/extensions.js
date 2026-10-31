import { api, apiList, apiWithMessage, withQuery } from './client';

export const listExtensions = (params) => apiList(withQuery('/extension-requests', params));
export const createExtension = (body) => apiWithMessage('/extension-requests', { method: 'POST', body });
export const approveExtension = (id) => apiWithMessage(`/extension-requests/${id}/approve`, { method: 'POST' });
export const rejectExtension = (id, alasan) => api(`/extension-requests/${id}/reject`, { method: 'POST', body: { alasan } });
