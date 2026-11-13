import { api, apiList, apiWithMessage, withQuery } from './client';

export const listLetters = (params) => apiList(withQuery('/letters', params));
export const generateLetter = (body) => apiWithMessage('/letters/generate', { method: 'POST', body });
export const approveLetter = (id) => api(`/letters/${id}/approve`, { method: 'POST' });
// Draft dicetak ulang dari data peserta, sekolah, kuota, dan identitas perusahaan saat ini; nomor dan tanggal tetap.
export const reprintLetter = (id) => api(`/letters/${id}/reprint`, { method: 'POST' });
export const sendLetter = (id) => api(`/letters/${id}/send`, { method: 'POST' });
// Setujui (bila Draft) lalu kirim beberapa surat: { berhasil: [id], gagal: [{ id, nomor, message }] }.
export const approveSendLetters = (ids) => apiWithMessage('/letters/bulk/approve-send', { method: 'POST', body: { ids } });
