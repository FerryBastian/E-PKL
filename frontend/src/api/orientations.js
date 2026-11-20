import { api, apiBlob, apiList, apiWithMessage, withQuery } from './client';

export const listOrientations = (params) => apiList(withQuery('/orientations', params));
export const getOrientation = (id) => api(`/orientations/${id}`);
export const createOrientation = (body) => api('/orientations', { method: 'POST', body });
export const inviteParticipants = (id, participantIds) => apiWithMessage(`/orientations/${id}/invite`, { method: 'POST', body: { participantIds } });
export const recordOrientationAttendance = (id, items) => api(`/orientations/${id}/attendance`, { method: 'PATCH', body: { items } });
export const updateOrientation = (id, body) => api(`/orientations/${id}`, { method: 'PATCH', body });
export const deleteOrientation = (id) => apiWithMessage(`/orientations/${id}`, { method: 'DELETE' });
// Surat pernyataan peserta di pembekalan (2026-11-20): isi untuk dibaca, lalu tanda tangan peserta (PNG data URL).
export const getAttendeeStatement = (id, participantId) => api(`/orientations/${id}/peserta/${participantId}/surat-pernyataan`);
export const signAttendeeStatement = (id, participantId, tandaTangan) => api(`/orientations/${id}/peserta/${participantId}/surat-pernyataan`, { method: 'POST', body: { tandaTangan } });
export const getAttendeeStatementPdf = (id, participantId) => apiBlob(`/orientations/${id}/peserta/${participantId}/surat-pernyataan.pdf`);
