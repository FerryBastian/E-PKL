import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './placement-changes.schema.js';
import * as anomalies from './anomalies.service.js';
import * as service from './placement-changes.service.js';

// Rolling dan perbantuan peserta: diusulkan Divisi atau HRD, disetujui divisi tertuju lalu HRD.
const router = Router();
router.use(authenticate, authorize('admin', 'hrd', 'divisi'));
const byId = { params: schema.idParams };
router.get('/', validate({ query: schema.listChangesQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  return successList(res, items, meta);
}));
router.get('/candidates', validate({ query: schema.candidatesQuery }), asyncHandler(async (req, res) => success(res, await service.candidates(req.validatedQuery, req.user))));
router.post('/', validate({ body: schema.createBody }), asyncHandler(async (req, res) => success(
  res, await service.create(req.body, req.user), req.body.koreksi ? 'Rolling koreksi dicatat dan penempatan peserta sudah diubah.' : 'Usulan dikirim ke divisi tertuju.', 201,
)));
router.get('/:id', validate(byId), asyncHandler(async (req, res) => success(res, await service.get(req.params.id, req.user))));
router.post('/:id/approve', validate(byId), asyncHandler(async (req, res) => success(res, await service.approve(req.params.id, req.user), 'Usulan disetujui.')));
router.post('/:id/reject', validate({ ...byId, body: schema.rejectBody }), asyncHandler(async (req, res) => success(res, await service.reject(req.params.id, req.body.alasan, req.user), 'Usulan ditolak.')));
export default router;

// Temuan penempatan tidak sesuai absensi (2026-11-20): untuk HRD dan admin.
export const anomaliesRouter = Router();
anomaliesRouter.use(authenticate, authorize('admin', 'hrd'));
anomaliesRouter.get('/', validate({ query: schema.anomalyListQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await anomalies.list(req.validatedQuery);
  return successList(res, items, meta);
}));
anomaliesRouter.post('/:id/abaikan', validate({ params: schema.idParams, body: schema.dismissBody }), asyncHandler(async (req, res) => success(res, await anomalies.dismiss(req.params.id, req.body, req.user), 'Temuan diabaikan.')));
