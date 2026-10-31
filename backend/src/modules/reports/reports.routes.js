import { Router } from 'express';
import { z } from '../../config/zod.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as service from './reports.service.js';

const id = z.coerce.number().int().positive();
const base = z.object({
  format: z.enum(['json', 'csv', 'xlsx']).default('json'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().trim().max(100).optional(),
  divisionId: id.optional(),
  workshopId: id.optional(),
  schoolId: id.optional(),
  majorId: id.optional(),
  status: z.enum(['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan']).optional(),
});
const berjalanQuery = base.extend({ year: z.coerce.number().int().min(2000).max(2100) });
const kunciQuery = base.extend({ period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Periode berformat YYYY-MM.' }) });

// JSON untuk tabel di aplikasi, CSV/XLSX untuk unduhan (semua baris, tanpa halaman).
const respond = (fn, fileBase) => asyncHandler(async (req, res) => {
  const query = req.validatedQuery;
  const result = await fn(query, req.user);
  if (query.format === 'json') return successList(res, result.items, result.meta);
  const name = `${fileBase}-${query.year ?? query.period}`;
  res.set('Cache-Control', 'private, no-store');
  if (query.format === 'csv') {
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.csv"` });
    return res.send(`\uFEFF${service.toCsvFile(result)}`);
  }
  res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}.xlsx"` });
  return res.send(await service.toXlsxFile(result));
});

const router = Router();
router.use(authenticate, authorize('admin', 'hrd', 'divisi'));
router.get('/pkl-berjalan', validate({ query: berjalanQuery }), respond(service.pklBerjalan, 'pkl-berjalan'));
router.get('/pkl-kunci', validate({ query: kunciQuery }), respond(service.pklKunci, 'pkl-kunci'));
export default router;
