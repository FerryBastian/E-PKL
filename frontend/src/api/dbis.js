import { api, apiBlob, apiWithMessage } from './client';

export const dbisStatus = () => api('/dbis/status');
export const setDbisActivation = (participantId, status) => api(`/participants/${participantId}/dbis-activation`, { method: 'PATCH', body: { status } });

export async function downloadDbisExport() {
  const blob = await apiBlob('/dbis/export');
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: 'peserta-untuk-dbis.csv' });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importDbisCsv(file) {
  const form = new FormData();
  form.append('file', file);
  return apiWithMessage('/dbis/import', { method: 'POST', body: form });
}
