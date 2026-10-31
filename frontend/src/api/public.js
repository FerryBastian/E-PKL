import { apiList, api, withQuery } from './client';

// Endpoint publik tidak butuh login; jika sedang masuk, token ikut terkirim tanpa efek.
export const listQuotas = (params) => apiList(withQuery('/public/quotas', params), { skipRefresh: true });
export const quotaFilters = () => api('/public/quotas/filters', { skipRefresh: true });
