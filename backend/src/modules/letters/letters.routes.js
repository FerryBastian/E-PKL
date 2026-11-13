import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './letters.schema.js';
import * as service from './letters.service.js';

const router = Router();
router.use(authenticate, authorize('admin', 'hrd'));
router.get('/', validate({ query: schema.listLettersQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  successList(res, items, meta);
}));
router.post('/generate', validate({ body: schema.generateBody }), asyncHandler(async (req, res) => success(res, await service.generateManual(req.body, req.user), 'Surat dibuat sebagai draft. Periksa lalu setujui sebelum dikirim.', 201)));
router.post('/bulk/approve-send', validate({ body: schema.bulkBody }), asyncHandler(async (req, res) => {
  const done = await service.bulkApproveSend(req.body, req.user);
  success(res, done, `${done.berhasil.length} surat disetujui dan dikirim${done.gagal.length ? `, ${done.gagal.length} gagal` : ''}.`);
}));
router.post('/:id/approve', validate({ params: schema.idParams }), asyncHandler(async (req, res) => success(res, await service.approve(req.params.id, req.user), 'Surat disetujui.')));
router.post('/:id/reprint', validate({ params: schema.idParams }), asyncHandler(async (req, res) => success(res, await service.reprint(req.params.id, req.user), 'Surat dicetak ulang dari data terbaru.')));
router.post('/:id/send', validate({ params: schema.idParams }), asyncHandler(async (req, res) => success(res, await service.send(req.params.id, req.user), 'Surat dikirim ke penerima.')));
router.get('/:id', validate({ params: schema.idParams }), asyncHandler(async (req, res) => success(res, await service.get(req.params.id))));
export default router;
