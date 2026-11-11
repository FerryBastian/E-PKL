import { api, apiList, withQuery } from './client';

export const listUsers = (params) => apiList(withQuery('/users', params));
export const createUser = (body) => api('/users', { method: 'POST', body });
export const updateUser = (id, body) => api(`/users/${id}`, { method: 'PATCH', body });
export const resendPasswordLink = (id) => api(`/users/${id}/password-link`, { method: 'POST' });
// Hapus permanen hanya untuk akun tanpa jejak kerja; server menolak akun berdata (USER_HAS_HISTORY).
export const deleteUser = (id) => api(`/users/${id}`, { method: 'DELETE' });

