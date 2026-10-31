import { apiList, withQuery } from './client';

export const listAuditLogs = (params) => apiList(withQuery('/audit-logs', params));
