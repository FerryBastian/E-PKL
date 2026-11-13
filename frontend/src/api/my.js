import { api, apiBlob, apiList, apiWithMessage, withQuery } from './client';

// Identitas instansi akun pemohon dan pencarian data sekolah/kampus untuk mengisinya.
export const getInstitution = () => api('/my/institution');
export const saveInstitution = (body) => apiWithMessage('/my/institution', { method: 'PUT', body });
export const searchInstitutions = (jenis, q) => api(withQuery('/my/institution/search', { jenis, q }));
export const institutionDetail = (jenis, id) => api(withQuery('/my/institution/detail', { jenis, id }));
// Akun instansi dan permintaan bergabung (2026-11-13).
export const listInstitutionAccounts = () => api('/my/institution/accounts');
export const decideInstitutionAccount = (id, approve) => api(`/my/institution/accounts/${id}/${approve ? 'approve' : 'reject'}`, { method: 'POST' });

// MOU instansi: diunggah instansi, divalidasi atau ditolak HRD.
// MOU adalah hubungan instansi dengan satu perusahaan (docs/multi-perusahaan.md); perusahaannya dikirim lewat X-Company.
const forCompany = (kode) => (kode ? { headers: { 'X-Company': kode } } : {});
export const getMyMou = (kode) => api('/my/mou', forCompany(kode));
export const submitMyMou = (body, kode) => api('/my/mou', { method: 'POST', body, ...forCompany(kode) });

// Monitoring siswa instansi: daftar siswa yang sedang/sudah PKL dan aktivitasnya dari DBIS.
export const listMyStudents = (params) => apiList(withQuery('/my/students', params));
export const getStudentActivity = (id, bulan) => api(withQuery(`/my/students/${id}/activity`, { bulan }));

// Rekap absensi satu periode cut-off untuk semua siswa instansi, berkas Excel.
export async function downloadMyRecap(periode) {
  const blob = await apiBlob(withQuery('/my/students/rekap-absensi', { periode }));
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: `Rekap-absensi-${periode}.xlsx` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
