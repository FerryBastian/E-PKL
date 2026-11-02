import { api, apiWithMessage, withQuery } from './client';

// Identitas instansi akun pemohon dan pencarian data sekolah/kampus untuk mengisinya.
export const getInstitution = () => api('/my/institution');
export const saveInstitution = (body) => apiWithMessage('/my/institution', { method: 'PUT', body });
export const searchInstitutions = (jenis, q) => api(withQuery('/my/institution/search', { jenis, q }));
export const institutionDetail = (jenis, id) => api(withQuery('/my/institution/detail', { jenis, id }));
