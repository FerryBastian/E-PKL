import { api, apiList, withQuery } from './client';

// Rolling dan perbantuan peserta: diusulkan Divisi atau HRD, disetujui divisi tertuju lalu HRD.
export const listPlacementChanges = (params) => apiList(withQuery('/placement-changes', params));
export const getPlacementChange = (id) => api(`/placement-changes/${id}`);
export const placementCandidates = (jenis, search) => api(withQuery('/placement-changes/candidates', { jenis, search }));
export const createPlacementChange = (body) => api('/placement-changes', { method: 'POST', body });
export const approvePlacementChange = (id) => api(`/placement-changes/${id}/approve`, { method: 'POST' });
export const rejectPlacementChange = (id, alasan) => api(`/placement-changes/${id}/reject`, { method: 'POST', body: { alasan } });
// Penempatan tidak sesuai absensi DBIS (2026-11-20): temuan untuk HRD, ditindaklanjuti dengan rolling koreksi atau diabaikan.
export const listPlacementAnomalies = (params) => apiList(withQuery('/placement-anomalies', params));
export const dismissPlacementAnomaly = (id, alasan) => api(`/placement-anomalies/${id}/abaikan`, { method: 'POST', body: { alasan } });
