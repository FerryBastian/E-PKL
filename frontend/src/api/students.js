import { api, apiBlob, apiWithMessage, withQuery } from './client';
import { saveBlob } from './files';

// Akun mahasiswa yang melamar sendiri (2026-11-11). Akun Google baru memilih menjadi mahasiswa lewat becomeStudent,
// lalu sesinya diperbarui supaya peran barunya terbaca.
// `jenis`: mahasiswa, atau siswa SMK/SMA yang mendaftar sendiri (2026-11-17). Keduanya berperan mahasiswa.
export const becomeStudent = (jenis = 'mahasiswa') => apiWithMessage('/my/mahasiswa/akun', { method: 'POST', body: { jenis } });
// Salah pilih jenis akun: kembali menjadi akun tanpa instansi selama belum pernah mendaftar (2026-11-17).
export const cancelStudentAccount = () => apiWithMessage('/my/mahasiswa/akun/batal', { method: 'POST' });
export const getStudentProfile = () => api('/my/mahasiswa/profil');
export const saveStudentProfile = (body) => api('/my/mahasiswa/profil', { method: 'PUT', body });
export const searchCampuses = (q) => api(withQuery('/my/mahasiswa/kampus/search', { jenis: 'kampus', q }));
export const searchSchools = (q) => api(withQuery('/my/mahasiswa/kampus/search', { jenis: 'sekolah', q }));
export const listMyApplications = () => api('/my/mahasiswa/lamaran');
export const applyAsStudent = (body) => api('/my/mahasiswa/lamaran', { method: 'POST', body });
export const downloadMyCertificate = async (id, noRegistrasi) => saveBlob(await apiBlob(`/my/mahasiswa/lamaran/${id}/sertifikat`), `Sertifikat-${noRegistrasi}.pdf`);
