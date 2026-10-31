import { apiBlob, apiList, withQuery } from './client';

export const reportPath = (kind) => (kind === 'kunci' ? '/reports/pkl-kunci' : '/reports/pkl-berjalan');
export const listReport = (kind, params) => apiList(withQuery(reportPath(kind), { ...params, format: 'json' }));

export async function downloadReport(kind, params, format) {
  const blob = await apiBlob(withQuery(reportPath(kind), { ...params, format, page: undefined, limit: undefined }));
  const name = kind === 'kunci' ? `pkl-kunci-${params.period}.${format}` : `pkl-berjalan-${params.year}.${format}`;
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
