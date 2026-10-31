import { api, apiList, apiWithMessage, withQuery } from './client';

export const listOrientations = (params) => apiList(withQuery('/orientations', params));
export const getOrientation = (id) => api(`/orientations/${id}`);
export const createOrientation = (body) => api('/orientations', { method: 'POST', body });
export const inviteParticipants = (id, participantIds) => apiWithMessage(`/orientations/${id}/invite`, { method: 'POST', body: { participantIds } });
export const recordOrientationAttendance = (id, items) => api(`/orientations/${id}/attendance`, { method: 'PATCH', body: { items } });
