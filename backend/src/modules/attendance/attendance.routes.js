import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './attendance.schema.js';
import * as service from './attendance.service.js';

// Monitoring absensi dan rekap worktime/lost time untuk HRD (semua peserta) dan Divisi (peserta divisinya). Instansi melihat
// absensi siswanya di Monitoring siswa, lewat /my/students/:id/activity.
const router = Router();
router.use(authenticate);
router.get('/recap', authorize('admin', 'hrd', 'divisi'), validate({ query: schema.recapQuery }), asyncHandler(async (req, res) => {
  const { meta, ...data } = await service.recap(req.validatedQuery, req.user);
  return res.status(200).json({ success: true, message: 'OK', data, meta });
}));
router.get('/pending-validations', authorize('admin', 'hrd'), asyncHandler(async (req, res) => {
  const { items, total } = await service.pendingValidations(req.user);
  return res.status(200).json({ success: true, message: 'OK', data: items, meta: { total } });
}));
router.post('/recap/:periode/validate', authorize('admin', 'hrd'), validate({ params: schema.periodeParams }),
  asyncHandler(async (req, res) => success(res, await service.validatePeriode(req.params.periode, req.user), 'Rekap worktime periode ini divalidasi.')));
router.get('/recap/:periode/uang-saku', authorize('admin', 'hrd'), validate({ params: schema.periodeParams }), asyncHandler(async (req, res) => {
  const { periode, buffer } = await service.allowanceFile(req.params.periode, req.user);
  res.set({
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="Uang-saku-${periode}.xlsx"`,
  });
  res.send(buffer);
}));
router.get('/participants/:id', authorize('admin', 'hrd', 'divisi'), validate({ params: schema.idParams, query: schema.activityQuery }),
  asyncHandler(async (req, res) => success(res, await service.activityForStaff(req.params.id, req.validatedQuery, req.user))));
export default router;
