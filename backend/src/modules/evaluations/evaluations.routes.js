import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './evaluations.schema.js';
import * as service from './evaluations.service.js';

// Penilaian akhir dan sertifikat: Divisi mengisi nilai peserta divisinya, HRD memverifikasi atau mengembalikan.
const router = Router();
router.use(authenticate);
const byParticipant = { params: schema.participantParams };
router.get('/', authorize('admin', 'hrd', 'divisi'), validate({ query: schema.listQueryEvaluations }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  return successList(res, items, meta);
}));
// Rute tanpa :participantId didaftarkan lebih dulu supaya `groups` dan `bulk` tidak terbaca sebagai id.
router.get('/groups', authorize('admin', 'hrd'), validate({ query: schema.groupsQueryEvaluations }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.groups(req.validatedQuery, req.user);
  return successList(res, items, meta);
}));
router.post('/bulk/verify', authorize('admin', 'hrd'), validate({ body: schema.bulkVerifyBody }), asyncHandler(async (req, res) => {
  const done = await service.bulkVerify(req.body, req.user);
  const message = `${done.berhasil.length} nilai diverifikasi dan sertifikatnya diterbitkan${done.gagal.length ? `, ${done.gagal.length} gagal` : ''}.`;
  return success(res, done, message);
}));
router.get('/:participantId', authorize('admin', 'hrd', 'divisi'), validate(byParticipant), asyncHandler(async (req, res) => success(res, await service.get(req.params.participantId, req.user))));
router.put('/:participantId', authorize('divisi'), validate({ ...byParticipant, body: schema.submitBody }),
  asyncHandler(async (req, res) => success(res, await service.submit(req.params.participantId, req.body, req.user), 'Nilai disimpan dan dikirim ke HRD untuk diverifikasi.')));
router.post('/:participantId/return', authorize('admin', 'hrd'), validate({ ...byParticipant, body: schema.returnBody }),
  asyncHandler(async (req, res) => success(res, await service.returnForFix(req.params.participantId, req.body.alasan, req.user), 'Nilai dikembalikan ke Divisi untuk diperbaiki.')));
router.post('/:participantId/verify', authorize('admin', 'hrd'), validate(byParticipant),
  asyncHandler(async (req, res) => success(res, await service.verify(req.params.participantId, req.user), 'Nilai diverifikasi dan sertifikat diterbitkan.')));
export default router;
