import { api, apiBlob, apiList, withQuery } from './client';

// Monitoring absensi dan rekap worktime/lost time per periode cut-off (HRD semua peserta, Divisi divisinya).
// Respons rekap: data berisi periode, tanggal, baris peserta, dan status validasi; meta berisi paginasi.
export async function getRecap(params) {
  const { items: data, meta } = await apiList(withQuery('/attendance/recap', params));
  return { ...data, meta };
}
export const validateRecap = (periode) => api(`/attendance/recap/${periode}/validate`, { method: 'POST' });
export const getParticipantActivity = (id, bulan) => api(withQuery(`/attendance/participants/${id}`, { bulan }));

// Excel uang saku satu periode yang sudah divalidasi (HRD dan admin), untuk diinput ke Tutup Buku DBIS.
export async function downloadAllowance(periode) {
  const blob = await apiBlob(`/attendance/recap/${periode}/uang-saku`);
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: `Uang-saku-${periode}.xlsx` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
