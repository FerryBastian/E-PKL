import { sentOrHeld } from '../../utils/delivery.js';
import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './orientations.schema.js';
import * as service from './orientations.service.js';

const byId = { params: schema.idParams };
const router = Router();
router.use(authenticate, authorize('admin', 'hrd'));
router.get('/', validate({ query: schema.listQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  successList(res, items, meta);
}));
router.post('/', validate({ body: schema.createBody }), asyncHandler(async (req, res) => success(res, await service.create(req.body, req.user), 'Sesi pembekalan dibuat.', 201)));
router.get('/:id', validate(byId), asyncHandler(async (req, res) => success(res, await service.get(req.params.id))));
router.patch('/:id', validate({ ...byId, body: schema.updateBody }), asyncHandler(async (req, res) => success(res, await service.update(req.params.id, req.body, req.user), 'Sesi pembekalan diperbarui.')));
router.delete('/:id', validate(byId), asyncHandler(async (req, res) => {
  const { dibatalkan } = await service.remove(req.params.id, req.user);
  success(res, { dibatalkan }, dibatalkan ? `Sesi pembekalan dihapus. ${dibatalkan} peserta diberi tahu pembatalannya.` : 'Sesi pembekalan dihapus.');
}));
router.post('/:id/invite', validate({ ...byId, body: schema.inviteBody }), asyncHandler(async (req, res) => {
  const session = await service.invite(req.params.id, req.body.participantIds, req.user);
  success(res, session, `${req.body.participantIds.length} peserta diundang. ${sentOrHeld('Undangan dikirim ke email peserta.', 'Undangannya ditahan karena pengiriman email sedang dimatikan.')}`);
}));
// Surat pernyataan peserta: dibaca di modal, lalu ditandatangani peserta yang hadir (2026-11-20).
router.get('/:id/peserta/:participantId/surat-pernyataan', validate({ params: schema.attendeeParams }),
  asyncHandler(async (req, res) => success(res, await service.statement(req.params.id, req.params.participantId))));
router.get('/:id/peserta/:participantId/surat-pernyataan.pdf', validate({ params: schema.attendeeParams }), asyncHandler(async (req, res) => {
  const { kodePeserta, buffer } = await service.statementPdf(req.params.id, req.params.participantId);
  res.set({ 'Cache-Control': 'private, no-store', 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="Surat-pernyataan-${kodePeserta}.pdf"` });
  res.send(buffer);
}));
router.post('/:id/peserta/:participantId/surat-pernyataan', validate({ params: schema.attendeeParams, body: schema.statementSignatureBody }),
  asyncHandler(async (req, res) => success(res, await service.signStatement(req.params.id, req.params.participantId, req.body, req.user), 'Surat pernyataan ditandatangani.')));
router.patch('/:id/attendance', validate({ ...byId, body: schema.attendanceBody }), asyncHandler(async (req, res) => success(res, await service.recordAttendance(req.params.id, req.body.items, req.user), 'Kehadiran dicatat.')));
export default router;
