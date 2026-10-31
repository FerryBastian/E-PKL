import { api, apiList, withQuery } from './client';

// Daftar referensi kecil; satu halaman berisi 100 cukup untuk dropdown dan halaman kelola.
const all = { limit: 100 };

export const listDivisions = (params = {}) => apiList(withQuery('/divisions', { ...all, ...params }));
export const createDivision = (body) => api('/divisions', { method: 'POST', body });
export const updateDivision = (id, body) => api(`/divisions/${id}`, { method: 'PATCH', body });

export const listWorkshops = (params = {}) => apiList(withQuery('/workshops', { ...all, ...params }));
export const createWorkshop = (body) => api('/workshops', { method: 'POST', body });
export const updateWorkshop = (id, body) => api(`/workshops/${id}`, { method: 'PATCH', body });

export const listMajors = (params = {}) => apiList(withQuery('/majors', { ...all, ...params }));
export const createMajor = (body) => api('/majors', { method: 'POST', body });
export const updateMajor = (id, body) => api(`/majors/${id}`, { method: 'PATCH', body });
