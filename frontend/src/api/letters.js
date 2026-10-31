import { api, apiList, apiWithMessage, withQuery } from './client';

export const listLetters = (params) => apiList(withQuery('/letters', params));
export const generateLetter = (body) => apiWithMessage('/letters/generate', { method: 'POST', body });
export const approveLetter = (id) => api(`/letters/${id}/approve`, { method: 'POST' });
export const sendLetter = (id) => api(`/letters/${id}/send`, { method: 'POST' });
