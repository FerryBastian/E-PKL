import { api } from './client';

// Parameter sistem (admin mengubah, HRD membaca) dan template surat per jenis.
export const listSettings = () => api('/settings');
export const updateSetting = (key, value) => api(`/settings/${key}`, { method: 'PATCH', body: { value } });
export const listLetterTemplates = () => api('/letters/templates');
export const updateLetterTemplate = (type, body) => api(`/letters/templates/${type}`, { method: 'PUT', body });
