import { Router } from 'express';
import { z } from '../../config/zod.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as institutions from '../institutions/institutions.service.js';
import * as controller from './schools.controller.js';
import * as schema from './schools.schema.js';

const staff = [authenticate, authorize('admin', 'hrd')];
const byId = { params: schema.idParams };

export const schoolsRouter = Router();
schoolsRouter.use(...staff);
schoolsRouter.get('/', validate({ query: schema.listSchoolsQuery }), asyncHandler(controller.listSchools));
schoolsRouter.post('/', validate({ body: schema.createSchoolBody }), asyncHandler(controller.createSchool));
schoolsRouter.get('/:id', validate(byId), asyncHandler(controller.getSchool));
schoolsRouter.patch('/:id', validate({ ...byId, body: schema.updateSchoolBody }), asyncHandler(controller.updateSchool));
schoolsRouter.delete('/:id', validate(byId), asyncHandler(controller.removeSchool));
schoolsRouter.get('/:id/mou', validate(byId), asyncHandler(controller.listSchoolMou));
schoolsRouter.post('/:id/mou', validate({ ...byId, body: schema.createMouBody }), asyncHandler(controller.createMou));
// Akun instansi dan permintaan bergabung (2026-11-13); HRD memutuskan bila instansi belum punya akun yang disetujui.
const byAccount = { params: schema.idParams.extend({ userId: z.coerce.number().int().positive() }) };
schoolsRouter.get('/:id/accounts', validate(byId), asyncHandler(async (req, res) => success(res, await institutions.listAccounts(req.params.id))));
schoolsRouter.post('/:id/accounts/:userId/approve', validate(byAccount),
  asyncHandler(async (req, res) => success(res, await institutions.decideJoin(req.params.id, req.params.userId, true, req.user), 'Akun disetujui bergabung.')));
schoolsRouter.post('/:id/accounts/:userId/reject', validate(byAccount),
  asyncHandler(async (req, res) => success(res, await institutions.decideJoin(req.params.id, req.params.userId, false, req.user), 'Permintaan bergabung ditolak.')));

export const mouRouter = Router();
mouRouter.use(...staff);
mouRouter.get('/expiring', validate({ query: schema.expiringQuery }), asyncHandler(controller.expiringMou));
mouRouter.get('/pending', validate({ query: schema.pendingMouQuery }), asyncHandler(controller.pendingMou));
mouRouter.patch('/:id', validate({ ...byId, body: schema.updateMouBody }), asyncHandler(controller.updateMou));
mouRouter.post('/:id/validate', validate(byId), asyncHandler(controller.validateMou));
mouRouter.post('/:id/reject', validate({ ...byId, body: schema.rejectMouBody }), asyncHandler(controller.rejectMou));
mouRouter.post('/:id/archive', validate({ ...byId, body: schema.archiveMouBody }), asyncHandler(controller.archiveMou));

export const proposalsRouter = Router();
proposalsRouter.use(...staff);
proposalsRouter.get('/', validate({ query: schema.listProposalsQuery }), asyncHandler(controller.listProposals));
proposalsRouter.post('/', validate({ body: schema.createProposalBody }), asyncHandler(controller.createProposal));
proposalsRouter.get('/:id', validate(byId), asyncHandler(controller.getProposal));
proposalsRouter.patch('/:id', validate({ ...byId, body: schema.updateProposalBody }), asyncHandler(controller.updateProposal));
proposalsRouter.post('/:id/notes', validate({ ...byId, body: schema.noteBody }), asyncHandler(controller.addProposalNote));
proposalsRouter.post('/:id/transition', validate({ ...byId, body: schema.transitionBody }), asyncHandler(controller.transitionProposal));
