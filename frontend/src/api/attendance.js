import { api, apiList, withQuery } from './client';

// Monitoring absensi dan rekap worktime/lost time per periode cut-off (HRD semua peserta, Divisi divisinya).
// Respons rekap: data berisi periode, tanggal, baris peserta, dan status validasi; meta berisi paginasi.
export async function getRecap(params) {
  const { items: data, meta } = await apiList(withQuery('/attendance/recap', params));
  return { ...data, meta };
}
export const validateRecap = (periode) => api(`/attendance/recap/${periode}/validate`, { method: 'POST' });
export const getParticipantActivity = (id, bulan) => api(withQuery(`/attendance/participants/${id}`, { bulan }));
