import { api, apiWithMessage } from './client';

// Pemetaan jabatan DBIS ke role E-PKL (2026-11-13); setiap perubahan mengembalikan daftar terbaru.
export const listJobMappings = () => api('/job-mappings');
export const createJobMapping = (body) => apiWithMessage('/job-mappings', { method: 'POST', body });
export const updateJobMapping = (id, role) => apiWithMessage(`/job-mappings/${id}`, { method: 'PATCH', body: { role } });
export const deleteJobMapping = (id) => apiWithMessage(`/job-mappings/${id}`, { method: 'DELETE' });
