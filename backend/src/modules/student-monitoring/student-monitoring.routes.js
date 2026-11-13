import { Router } from 'express';
import { verifiedInstitution } from '../../utils/institution.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './student-monitoring.schema.js';
import * as service from './student-monitoring.service.js';

// Akun pemohon: siswa instansinya yang sedang atau sudah PKL, dan aktivitasnya dari DBIS.
const router = Router();
router.use(authenticate, authorize('pemohon'), verifiedInstitution);
router.get('/', validate({ query: schema.listStudentsQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  return successList(res, items, meta);
}));
router.get('/rekap-absensi', validate({ query: schema.recapQuery }), asyncHandler(async (req, res) => {
  const { periode, buffer } = await service.recapFile(req.validatedQuery, req.user);
  res.set({
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="Rekap-absensi-${periode}.xlsx"`,
  });
  res.send(buffer);
}));
router.get('/:id/activity', validate({ params: schema.idParams, query: schema.activityQuery }),
  asyncHandler(async (req, res) => success(res, await service.activity(req.params.id, req.validatedQuery, req.user))));
export default router;
