import { api, apiList, withQuery } from './client';

export const listOutbox = (params) => apiList(withQuery('/notifications/outbox', params));
export const retryNotification = (id) => api(`/notifications/${id}/retry`, { method: 'POST' });
export const sendTestEmail = (recipient) => api('/notifications/test-email', { method: 'POST', body: { recipient } });
