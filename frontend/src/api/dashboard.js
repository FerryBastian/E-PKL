import { api } from './client';

export const dashboardSummary = () => api('/dashboard/summary');
// Jumlah tugas tertunda per menu (nama rute), untuk penanda sidebar.
export const pendingTasks = () => api('/dashboard/tasks');
