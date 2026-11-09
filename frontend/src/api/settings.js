import { api } from './client';

// Parameter sistem (admin mengubah, HRD membaca). Template surat ditanam di kode backend, tidak lewat API.
export const listSettings = () => api('/settings');
export const updateSetting = (key, value) => api(`/settings/${key}`, { method: 'PATCH', body: { value } });
