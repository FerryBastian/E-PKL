import { api } from './client';

// Identitas perusahaan aktif (docs/multi-perusahaan.md): kop surat, sertifikat, dan portal publik.
export const getActiveCompany = () => api('/companies/active');
export const updateActiveCompany = (body) => api('/companies/active', { method: 'PATCH', body });
