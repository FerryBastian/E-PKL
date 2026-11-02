import { api, apiList, apiWithMessage, withQuery } from './client';

// Identitas instansi akun pemohon dan pencarian data sekolah/kampus untuk mengisinya.
export const getInstitution = () => api('/my/institution');
export const saveInstitution = (body) => apiWithMessage('/my/institution', { method: 'PUT', body });
export const searchInstitutions = (jenis, q) => api(withQuery('/my/institution/search', { jenis, q }));
export const institutionDetail = (jenis, id) => api(withQuery('/my/institution/detail', { jenis, id }));

// MOU instansi: diunggah instansi, divalidasi atau ditolak HRD.
export const getMyMou = () => api('/my/mou');
export const submitMyMou = (body) => api('/my/mou', { method: 'POST', body });

// Monitoring siswa instansi: daftar siswa yang sedang/sudah PKL dan aktivitasnya dari DBIS.
export const listMyStudents = (params) => apiList(withQuery('/my/students', params));
export const getStudentActivity = (id, bulan) => api(withQuery(`/my/students/${id}/activity`, { bulan }));
