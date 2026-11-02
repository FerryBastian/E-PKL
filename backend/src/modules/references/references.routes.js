import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './references.controller.js';
import * as schema from './references.schema.js';

const manage = authorize('admin', 'hrd');

// Semua peran yang sudah masuk boleh membaca daftar aktif (dipakai di dropdown formulir).
export const divisionsRouter = Router();
divisionsRouter.use(authenticate);
divisionsRouter.get('/', validate({ query: schema.listReferenceQuery }), asyncHandler(controller.listDivisions));
divisionsRouter.post('/', manage, validate({ body: schema.createDivision }), asyncHandler(controller.createDivision));
divisionsRouter.patch('/:id', manage, validate({ params: schema.idParams, body: schema.updateDivision }), asyncHandler(controller.updateDivision));

export const workshopsRouter = Router();
workshopsRouter.use(authenticate);
workshopsRouter.get('/', validate({ query: schema.listWorkshopQuery }), asyncHandler(controller.listWorkshops));
workshopsRouter.post('/', manage, validate({ body: schema.createWorkshop }), asyncHandler(controller.createWorkshop));
workshopsRouter.patch('/:id', manage, validate({ params: schema.idParams, body: schema.updateWorkshop }), asyncHandler(controller.updateWorkshop));

export const majorsRouter = Router();
majorsRouter.use(authenticate);
majorsRouter.get('/', validate({ query: schema.listReferenceQuery }), asyncHandler(controller.listMajors));
majorsRouter.post('/', manage, validate({ body: schema.createNamed }), asyncHandler(controller.createMajor));
majorsRouter.patch('/:id', manage, validate({ params: schema.idParams, body: schema.updateNamed }), asyncHandler(controller.updateMajor));
