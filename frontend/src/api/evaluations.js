import { api, apiList, withQuery } from './client';

// Penilaian akhir dan sertifikat: Divisi mengisi nilai, HRD memverifikasi atau mengembalikan.
export const listEvaluations = (params) => apiList(withQuery('/evaluations', params));
export const getEvaluation = (participantId) => api(`/evaluations/${participantId}`);
export const submitEvaluation = (participantId, body) => api(`/evaluations/${participantId}`, { method: 'PUT', body });
export const returnEvaluation = (participantId, alasan) => api(`/evaluations/${participantId}/return`, { method: 'POST', body: { alasan } });
export const verifyEvaluation = (participantId) => api(`/evaluations/${participantId}/verify`, { method: 'POST' });
