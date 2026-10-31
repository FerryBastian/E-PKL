import { api, apiList, apiWithMessage, withQuery } from './client';

export const listApplications = (params) => apiList(withQuery('/applications', params));
export const getApplication = (id) => api(`/applications/${id}`);
export const createApplication = (body) => apiWithMessage('/applications', { method: 'POST', body });
