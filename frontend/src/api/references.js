import { apiList, withQuery } from './client';

// Daftar referensi kecil; satu halaman berisi 100 cukup untuk dropdown. Divisi dan workshop kelak diisi dari data
// karyawan DBIS; jurusan bertambah lewat form kebutuhan. Karena itu tidak ada halaman kelola di frontend.
const all = { limit: 100 };

export const listDivisions = (params = {}) => apiList(withQuery('/divisions', { ...all, ...params }));
export const listWorkshops = (params = {}) => apiList(withQuery('/workshops', { ...all, ...params }));
export const listMajors = (params = {}) => apiList(withQuery('/majors', { ...all, ...params }));
