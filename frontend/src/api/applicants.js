import { api, apiList, apiWithMessage, withQuery } from './client';

export const listApplicants = (params) => apiList(withQuery('/application-students', params));
export const getApplicant = (id) => api(`/application-students/${id}`);
export const scheduleInterview = (id, body) => api(`/application-students/${id}/interviews`, { method: 'POST', body });
export const recordAttendance = (interviewId, body) => api(`/interviews/${interviewId}`, { method: 'PATCH', body });
export const acceptApplicant = (id, body) => apiWithMessage(`/application-students/${id}/accept`, { method: 'POST', body });
export const rejectApplicant = (id, alasan) => api(`/application-students/${id}/reject`, { method: 'POST', body: { alasan } });
// Master List per kuota dan aksi massal; hasil aksi massal berisi { berhasil: [id], gagal: [{ id, nama, message }] }.
export const listApplicantGroups = (params) => apiList(withQuery('/application-students/groups', params));
// Pendaftaran instansi per instansi (2026-11-17): { school, total, pengajuan, statusCounts }.
export const listApplicantSchoolGroups = (params) => apiList(withQuery('/application-students/schools', params));
export const bulkScheduleInterviews = (body) => apiWithMessage('/application-students/bulk/interviews', { method: 'POST', body });
export const bulkRejectApplicants = (body) => apiWithMessage('/application-students/bulk/reject', { method: 'POST', body });
