import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { createByHrd } from '../applications/applications.service.js';
import { hrdApplicantBody } from '../applications/applications.schema.js';
import * as controller from './requests.controller.js';
import * as schema from './requests.schema.js';

const staff = authorize('admin', 'hrd');
const divisi = authorize('divisi');
const byId = { params: schema.idParams };

const router = Router();
router.use(authenticate, authorize('admin', 'hrd', 'divisi'));
router.get('/', validate({ query: schema.listRequestsQuery }), asyncHandler(controller.list));
// Didaftarkan sebelum /:id supaya `groups` tidak terbaca sebagai id.
router.get('/groups', staff, validate({ query: schema.groupsRequestsQuery }), asyncHandler(controller.groups));
router.post('/', divisi, validate({ body: schema.createRequestBody }), asyncHandler(controller.create));
router.get('/:id', validate(byId), asyncHandler(controller.get));
// Divisi mengubah draft; HRD merevisi pengajuan yang Diajukan (2026-11-20).
router.patch('/:id', validate({ ...byId, body: schema.updateRequestBody }), asyncHandler(controller.update));
router.delete('/:id', validate(byId), asyncHandler(controller.remove));
router.post('/:id/submit', divisi, validate(byId), asyncHandler(controller.submit));
router.post('/:id/review', staff, validate({ ...byId, body: schema.reviewBody }), asyncHandler(controller.review));
router.post('/:id/publish', staff, validate({ ...byId, body: schema.publishBody }), asyncHandler(controller.publish));
router.post('/:id/close', staff, validate({ ...byId, body: schema.closeBody }), asyncHandler(controller.close));
// HRD mendaftarkan satu pelamar di program yang sudah ditutup; kuota ditambah satu (persetujuan klien 2026-11-20).
router.post('/:id/pelamar', staff, validate({ ...byId, body: hrdApplicantBody }), asyncHandler(async (req, res) => {
  const application = await createByHrd(req.params.id, req.body, req.user);
  success(res, application, `${req.body.nama} didaftarkan dengan nomor ${application.students[0].noRegistrasiPeserta}.`, 201);
}));
export default router;
