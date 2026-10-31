import { api, apiList, apiWithMessage, withQuery } from './client';

export const listApplicants = (params) => apiList(withQuery('/application-students', params));
export const getApplicant = (id) => api(`/application-students/${id}`);
export const scheduleInterview = (id, body) => api(`/application-students/${id}/interviews`, { method: 'POST', body });
export const recordAttendance = (interviewId, body) => api(`/interviews/${interviewId}`, { method: 'PATCH', body });
export const acceptApplicant = (id, body) => apiWithMessage(`/application-students/${id}/accept`, { method: 'POST', body });
export const rejectApplicant = (id, alasan) => api(`/application-students/${id}/reject`, { method: 'POST', body: { alasan } });
