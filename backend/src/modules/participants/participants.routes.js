import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { applyLimiter, publicLimiter } from '../../middleware/rate-limit.js';
import { namedFiles, singleFile } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './participants.controller.js';
import * as schema from './participants.schema.js';

const staff = authorize('admin', 'hrd');
const byId = { params: schema.idParams };

// Divisi boleh membaca peserta divisinya (data kerja saja); semua perubahan oleh HRD dan admin.
export const participantsRouter = Router();
participantsRouter.use(authenticate, authorize('admin', 'hrd', 'divisi'));
participantsRouter.get('/', validate({ query: schema.listParticipantsQuery }), asyncHandler(controller.list));
// Didaftarkan sebelum /:id supaya `export`, `data-diri`, dan `stages` tidak terbaca sebagai id.
participantsRouter.get('/export', staff, validate({ query: schema.exportParticipantsQuery }), asyncHandler(controller.exportXlsx));
participantsRouter.get('/data-diri', staff, validate({ query: schema.dataDiriQuery }), asyncHandler(controller.listDataDiri));
participantsRouter.get('/stages', validate({ query: schema.participantStagesQuery }), asyncHandler(controller.stages));
participantsRouter.get('/:id', validate(byId), asyncHandler(controller.get));
participantsRouter.patch('/:id', staff, validate({ ...byId, body: schema.updateParticipantBody }), asyncHandler(controller.update));
participantsRouter.post('/:id/documents/:type/verify', staff, validate({ params: schema.documentParams, body: schema.verifyDocumentBody }), asyncHandler(controller.verifyDocument));
participantsRouter.post('/:id/documents/:type', staff, singleFile(), validate({ params: schema.documentParams }), asyncHandler(controller.uploadDocument));
participantsRouter.get('/:id/surat-pernyataan', staff, validate(byId), asyncHandler(controller.statementForStaff));
participantsRouter.post('/:id/data-complete', staff, validate(byId), asyncHandler(controller.markDataComplete));
participantsRouter.patch('/:id/dbis-activation', staff, validate({ ...byId, body: schema.dbisActivationBody }), asyncHandler(controller.setDbisActivation));
participantsRouter.post('/:id/end', staff, validate({ ...byId, body: schema.endBody }), asyncHandler(controller.endParticipation));
participantsRouter.post('/:id/data-link', staff, validate(byId), asyncHandler(controller.requestDataLink));

// Form data diri lewat tautan token, tanpa login.
export const participantFormRouter = Router();
participantFormRouter.get('/:token', publicLimiter, validate({ params: schema.tokenParams }), asyncHandler(controller.getForm));
participantFormRouter.post(
  '/:token/surat-pernyataan',
  publicLimiter,
  validate({ params: schema.tokenParams, body: schema.statementPreviewBody }),
  asyncHandler(controller.previewStatement),
);
participantFormRouter.post(
  '/:token',
  applyLimiter,
  namedFiles(schema.documentType.options),
  // Galat isian digabung dengan pemeriksaan rekening dan dokumen di service, supaya siswa melihat semuanya sekaligus.
  validate({ params: schema.tokenParams, body: schema.dataFormBody, deferBody: true }),
  asyncHandler(controller.submitForm),
);

// Perpanjangan: HRD dan Divisi (peserta divisinya) membuat dan memproses sesuai perannya.
export const extensionsRouter = Router();
extensionsRouter.use(authenticate, authorize('admin', 'hrd', 'divisi'));
extensionsRouter.get('/', validate({ query: schema.extensionListQuery }), asyncHandler(controller.listExtensions));
extensionsRouter.post('/', validate({ body: schema.extensionBody }), asyncHandler(controller.createExtension));
extensionsRouter.post('/:id/approve', validate(byId), asyncHandler(controller.approveExtension));
extensionsRouter.post('/:id/reject', validate({ ...byId, body: schema.rejectBody }), asyncHandler(controller.rejectExtension));
