import { api, apiBlob, apiWithMessage, withQuery } from './client';
import { saveBlob } from './files';

// Akun mahasiswa yang melamar sendiri (2026-11-11). Akun Google baru memilih menjadi mahasiswa lewat becomeStudent,
// lalu sesinya diperbarui supaya peran barunya terbaca.
export const becomeStudent = () => apiWithMessage('/my/mahasiswa/akun', { method: 'POST', body: { jenis: 'mahasiswa' } });
export const getStudentProfile = () => api('/my/mahasiswa/profil');
export const saveStudentProfile = (body) => api('/my/mahasiswa/profil', { method: 'PUT', body });
export const searchCampuses = (q) => api(withQuery('/my/mahasiswa/kampus/search', { jenis: 'kampus', q }));
export const listMyApplications = () => api('/my/mahasiswa/lamaran');
export const applyAsStudent = (body) => api('/my/mahasiswa/lamaran', { method: 'POST', body });
export const downloadMyCertificate = async (id, noRegistrasi) => saveBlob(await apiBlob(`/my/mahasiswa/lamaran/${id}/sertifikat`), `Sertifikat-${noRegistrasi}.pdf`);
