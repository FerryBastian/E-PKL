import { Router } from 'express';
import multer from 'multer';
import { z } from '../../config/zod.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success, successList } from '../../utils/api-response.js';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { listQuery } from '../../utils/pagination.js';
import { promoteIfReady } from '../participants/participants.service.js';
import * as service from './dbis.service.js';

// File impor CSV tidak bisa dikenali dari isinya, jadi dibatasi ukuran dan ekstensinya saja.
const csvUpload = Object.assign(multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024, files: 1 } }).single('file'), { openapi: { files: ['file'] } });
const logsQuery = listQuery(['createdAt'], '-createdAt').extend({ entity: z.string().max(50).optional(), entityId: z.coerce.number().int().positive().optional() });

const router = Router();
router.use(authenticate, authorize('admin', 'hrd'));
router.get('/status', (req, res) => success(res, service.status()));
router.get('/export', asyncHandler(async (req, res) => {
  const { csv } = await service.exportCsv(req.user);
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="peserta-untuk-dbis.csv"', 'Cache-Control': 'private, no-store' });
  res.send(`\uFEFF${csv}`);
}));
router.post('/import', csvUpload, asyncHandler(async (req, res) => {
  if (!req.file || !/\.csv$/i.test(req.file.originalname)) {
    throw new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', [{ field: 'file', message: 'Pilih file CSV hasil dari DBIS.' }]);
  }
  const result = await service.importCsv(req.file.buffer, req.user, promoteIfReady);
  success(res, result, `${result.diperbarui} status akun DBIS diperbarui.`);
}));
router.get('/logs', validate({ query: logsQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.listLogs(req.validatedQuery);
  successList(res, items, meta);
}));
export default router;
