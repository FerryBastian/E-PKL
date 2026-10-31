import { api, apiList, apiWithMessage, withQuery } from './client';

export const listParticipants = (params) => apiList(withQuery('/participants', params));
export const getParticipant = (id) => api(`/participants/${id}`);
export const updateParticipant = (id, body) => api(`/participants/${id}`, { method: 'PATCH', body });
export const verifyDocument = (id, type, body) => api(`/participants/${id}/documents/${type}/verify`, { method: 'POST', body });
export const markDataComplete = (id) => api(`/participants/${id}/data-complete`, { method: 'POST' });
export const resendDataLink = (id) => apiWithMessage(`/participants/${id}/data-link`, { method: 'POST' });
export const participantHistory = (id) => apiList(withQuery('/audit-logs', { entity: 'participants', entityId: id, limit: 50, sort: '-createdAt' }));
export const endParticipation = (id, body) => api(`/participants/${id}/end`, { method: 'POST', body });
