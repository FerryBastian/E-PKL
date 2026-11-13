import { api, apiBlob, apiList, apiWithMessage, withQuery } from './client';
import { saveBlob } from './files';

export const listParticipants = (params) => apiList(withQuery('/participants', params));
// Data Diri PKL: saringan sama dengan daftar, NIK dan rekening tersamar dari server.
export const listDataDiri = (params) => apiList(withQuery('/participants/data-diri', params));
export const getParticipant = (id) => api(`/participants/${id}`);
export const updateParticipant = (id, body) => api(`/participants/${id}`, { method: 'PATCH', body });
export const verifyDocument = (id, type, body) => api(`/participants/${id}/documents/${type}/verify`, { method: 'POST', body });
// HRD mengunggah dokumen atas nama peserta (langsung terverifikasi), mis. scan surat pernyataan peserta lama.
export function uploadDocument(id, type, file) {
  const body = new FormData();
  body.append('file', file);
  return api(`/participants/${id}/documents/${type}`, { method: 'POST', body });
}
// Surat pernyataan terisi data peserta tersimpan, untuk dicetakkan HRD.
export const downloadStatement = async (id, kodePeserta) => saveBlob(await apiBlob(`/participants/${id}/surat-pernyataan`), `Surat-pernyataan-${kodePeserta}.pdf`);
export const markDataComplete = (id) => api(`/participants/${id}/data-complete`, { method: 'POST' });
// Tautan form data diri ke email dan/atau WhatsApp peserta: { url, email, whatsapp } (2026-11-13).
export const requestDataLink = (id) => apiWithMessage(`/participants/${id}/data-link`, { method: 'POST' });
export const participantHistory = (id) => apiList(withQuery('/audit-logs', { entity: 'participants', entityId: id, limit: 50, sort: '-createdAt' }));
export const endParticipation = (id, body) => api(`/participants/${id}/end`, { method: 'POST', body });
// Master Data per angkatan (tanggal masuk); isi tiap angkatan diambil dengan listParticipants({ tanggalMasuk }).
// Jumlah peserta per tahap (segera_selesai, berjalan, akan_masuk, selesai) untuk halaman Peserta divisi.
export const participantStages = (params) => api(withQuery('/participants/stages', params));

// Excel Master Data dengan filter yang sama seperti daftar di halaman; nama berkas sama dengan yang dikirim server.
export async function exportParticipants(params, filename) {
  saveBlob(await apiBlob(withQuery('/participants/export', params)), filename);
}
