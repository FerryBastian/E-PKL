import { api } from './client';

export const myApplications = () => api('/my/applications');
export const requestDataLink = (id) => api(`/my/applications/${id}/data-link`, { method: 'POST' });
export const myProfile = () => api('/my/profile');
