import { api, apiList, withQuery } from './client';

export const listUsers = (params) => apiList(withQuery('/users', params));
export const createUser = (body) => api('/users', { method: 'POST', body });
export const updateUser = (id, body) => api(`/users/${id}`, { method: 'PATCH', body });
export const resendPasswordLink = (id) => api(`/users/${id}/password-link`, { method: 'POST' });

export const listPendingSchoolAccounts = () => api('/school-accounts');
export const approveSchoolAccount = (id) => api(`/school-accounts/${id}/approve`, { method: 'POST' });
export const rejectSchoolAccount = (id, alasan) => api(`/school-accounts/${id}/reject`, { method: 'POST', body: { alasan } });
