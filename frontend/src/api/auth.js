import { api, apiWithMessage } from './client';

const noRefresh = { skipRefresh: true };

export const login = (email, password) => api('/auth/login', { method: 'POST', body: { email, password }, ...noRefresh });
export const refresh = () => api('/auth/refresh', { method: 'POST', ...noRefresh });
export const logout = () => api('/auth/logout', { method: 'POST', ...noRefresh });
export const me = () => api('/auth/me');
export const switchTargets = () => api('/auth/switch-targets');
export const switchAccount = (userId) => api('/auth/switch', { method: 'POST', body: { userId } });
export const forgotPassword = (email) => apiWithMessage('/auth/forgot-password', { method: 'POST', body: { email }, ...noRefresh });
export const resetPassword = (token, password) => apiWithMessage('/auth/reset-password', { method: 'POST', body: { token, password }, ...noRefresh });
export const registerSchool = (body) => apiWithMessage('/auth/register-sekolah', { method: 'POST', body, ...noRefresh });
export const verifyEmail = (token) => apiWithMessage('/auth/verify-email', { method: 'POST', body: { token }, ...noRefresh });
