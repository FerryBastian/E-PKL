import { api, apiList, withQuery } from './client';

export const listOutbox = (params) => apiList(withQuery('/notifications/outbox', params));
export const retryNotification = (id) => api(`/notifications/${id}/retry`, { method: 'POST' });
export const sendTestEmail = (recipient) => api('/notifications/test-email', { method: 'POST', body: { recipient } });
export const sendTestWhatsapp = (recipient) => api('/notifications/test-whatsapp', { method: 'POST', body: { recipient } });

// Notifikasi aplikasi milik akun yang masuk (lonceng di bilah atas, 2026-11-19).
export const listInbox = (sebelum) => api(withQuery('/my/notifications', { sebelum }));
export const getInboxUnread = () => api('/my/notifications/unread');
export const markInboxRead = (id) => api(`/my/notifications/${id}/read`, { method: 'POST' });
export const markAllInboxRead = () => api('/my/notifications/read-all', { method: 'POST' });
