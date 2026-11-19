import { Router } from 'express';
import { env } from '../../config/env.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './letters.schema.js';
import * as service from './letters.service.js';

// Pengiriman email dimatikan sementara (MESSAGING_PAUSED): surat tetap Disetujui dan bisa dikirim lagi nanti.
const HELD = 'Surat disetujui, tetapi belum dikirim karena pengiriman email sedang dimatikan. Kirim lagi setelah pengiriman dinyalakan.';
const router = Router();
router.use(authenticate, authorize('admin', 'hrd'));
router.get('/', validate({ query: schema.listLettersQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  successList(res, items, meta);
}));
router.post('/generate', validate({ body: schema.generateBody }), asyncHandler(async (req, res) => success(res, await service.generateManual(req.body, req.user), 'Surat dibuat sebagai draft. Periksa lalu setujui sebelum dikirim.', 201)));
router.post('/bulk/approve-send', validate({ body: schema.bulkBody }), asyncHandler(async (req, res) => {
  const done = await service.bulkApproveSend(req.body, req.user);
  const sent = env.messagingPaused ? 'disetujui, pengirimannya ditahan' : 'disetujui dan dikirim';
  success(res, done, `${done.berhasil.length} surat ${sent}${done.gagal.length ? `, ${done.gagal.length} gagal` : ''}.`);
}));
router.post('/:id/approve', validate({ params: schema.idParams }), asyncHandler(async (req, res) => success(res, await service.approve(req.params.id, req.user), 'Surat disetujui.')));
router.post('/:id/reprint', validate({ params: schema.idParams }), asyncHandler(async (req, res) => success(res, await service.reprint(req.params.id, req.user), 'Surat dicetak ulang dari data terbaru.')));
router.post('/:id/send', validate({ params: schema.idParams }), asyncHandler(async (req, res) => {
  const letter = await service.send(req.params.id, req.user);
  success(res, letter, letter.status === 'terkirim' ? 'Surat dikirim ke penerima.' : HELD);
}));
router.get('/:id', validate({ params: schema.idParams }), asyncHandler(async (req, res) => success(res, await service.get(req.params.id))));
export default router;
