import { api, apiBlob, apiList, apiWithMessage, withQuery } from './client';

// Penilaian akhir dan sertifikat: Divisi mengisi nilai, HRD memverifikasi atau mengembalikan.
export const listEvaluations = (params) => apiList(withQuery('/evaluations', params));
export const getEvaluation = (participantId) => api(`/evaluations/${participantId}`);
export const submitEvaluation = (participantId, body) => api(`/evaluations/${participantId}`, { method: 'PUT', body });
export const returnEvaluation = (participantId, alasan) => api(`/evaluations/${participantId}/return`, { method: 'POST', body: { alasan } });
// Koreksi HRD sebelum sertifikat terbit: { aspek: [{ nama, kelompok, nilai }], kompetensiKeahlian }.
export const correctEvaluation = (participantId, body) => api(`/evaluations/${participantId}/correction`, { method: 'PUT', body });
// Pratinjau PDF sertifikat sebelum terbit (HRD/admin): tanpa nomor, bertanda PRATINJAU, tidak disimpan.
export const previewCertificate = (participantId) => apiBlob(`/evaluations/${participantId}/certificate-preview`);
export const verifyEvaluation = (participantId) => api(`/evaluations/${participantId}/verify`, { method: 'POST' });
// Penilaian per divisi (HRD/admin) dan verifikasi massal: { berhasil: [id], gagal: [{ id, nama, message }] }.
export const listEvaluationGroups = (params) => apiList(withQuery('/evaluations/groups', params));
export const bulkVerifyEvaluations = (participantIds) => apiWithMessage('/evaluations/bulk/verify', { method: 'POST', body: { participantIds } });
// Kompetensi penilaian per divisi dan workshop: Divisi untuk divisinya sendiri, HRD/admin semua divisi.
export const getAspectSettings = () => api('/evaluations/aspects');
export const saveAspectSettings = (divisionId, body) => api(`/evaluations/aspects/${divisionId}`, { method: 'PUT', body });
