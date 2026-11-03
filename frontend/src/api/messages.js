import { api, apiList, withQuery } from './client';

// Chat instansi dengan HRD. Instansi punya satu percakapan (/my/messages); HRD melihat semua instansi (/institution-messages).
export const getMyChat = () => api('/my/messages');
export const sendMyMessage = (isi) => api('/my/messages', { method: 'POST', body: { isi } });
export const listThreads = (params) => apiList(withQuery('/institution-messages', params));
export const getThread = (id) => api(`/institution-messages/${id}`);
export const replyThread = (id, isi) => api(`/institution-messages/${id}/replies`, { method: 'POST', body: { isi } });
export const markThreadHandled = (id) => api(`/institution-messages/${id}/handled`, { method: 'POST' });
