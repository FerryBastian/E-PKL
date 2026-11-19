import { sentOrHeld } from '../../utils/delivery.js';
import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './nurturings.schema.js';
import * as service from './nurturings.service.js';

// Nurturing: Divisi atau HRD melaporkan pelanggaran, HRD memanggil siswa dan mencatat hasilnya.
const router = Router();
router.use(authenticate, authorize('admin', 'hrd', 'divisi'));
const byId = { params: schema.idParams };
const staff = authorize('admin', 'hrd');
router.get('/', validate({ query: schema.listNurturingQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  return successList(res, items, meta);
}));
router.get('/candidates', validate({ query: schema.candidatesQuery }), asyncHandler(async (req, res) => success(res, await service.candidates(req.validatedQuery, req.user))));
router.post('/', validate({ body: schema.createBody }), asyncHandler(async (req, res) => success(res, await service.create(req.body, req.user), 'Laporan nurturing dikirim ke HRD.', 201)));
router.get('/:id', validate(byId), asyncHandler(async (req, res) => success(res, await service.get(req.params.id, req.user))));
router.patch('/:id', validate({ ...byId, body: schema.updateBody }),
  asyncHandler(async (req, res) => success(res, await service.update(req.params.id, req.body, req.user), 'Laporan nurturing diperbarui.')));
router.post('/:id/schedule', staff, validate({ ...byId, body: schema.scheduleBody }),
  asyncHandler(async (req, res) => success(res, await service.schedule(req.params.id, req.body, req.user), `Jadwal disimpan. ${sentOrHeld('Panggilan dikirim ke siswa.', 'Panggilan ke siswa ditahan karena pengiriman email dan WhatsApp sedang dimatikan.')}`)));
router.post('/:id/complete', staff, validate({ ...byId, body: schema.completeBody }),
  asyncHandler(async (req, res) => success(res, await service.complete(req.params.id, req.body, req.user), 'Hasil nurturing dicatat.')));
router.post('/:id/cancel', staff, validate({ ...byId, body: schema.cancelBody }),
  asyncHandler(async (req, res) => success(res, await service.cancel(req.params.id, req.body.alasan, req.user), 'Laporan nurturing dibatalkan.')));
export default router;
