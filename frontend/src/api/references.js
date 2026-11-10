import { api, apiList, withQuery } from './client';

// Daftar referensi kecil; satu halaman berisi 100 cukup untuk dropdown. Divisi dan workshop kelak diisi dari data
// karyawan DBIS; jurusan bertambah lewat form kebutuhan. Karena itu tidak ada halaman kelola di frontend.
const all = { limit: 100 };

export const listDivisions = (params = {}) => apiList(withQuery('/divisions', { ...all, ...params }));
export const listWorkshops = (params = {}) => apiList(withQuery('/workshops', { ...all, ...params }));
export const listMajors = (params = {}) => apiList(withQuery('/majors', { ...all, ...params }));

// Aspek penilaian per divisi dan per workshop (review klien butir 11), diatur HRD dari halaman Penilaian.
export const updateDivision = (id, body) => api(`/divisions/${id}`, { method: 'PATCH', body });
export const updateWorkshop = (id, body) => api(`/workshops/${id}`, { method: 'PATCH', body });
