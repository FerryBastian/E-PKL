import { Router } from 'express';
import { z } from '../../config/zod.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as service from './employees.service.js';

// Pemetaan jabatan DBIS ke role E-PKL (2026-11-13): hanya superadmin.
const role = z.enum(service.MAPPABLE_ROLES).nullable();
const byId = { params: z.object({ id: z.coerce.number().int().positive() }) };
const createBody = z.object({ jabatan: z.string().trim().min(2, { message: 'Tulis nama jabatan seperti di DBIS.' }).max(120), role });
const updateBody = z.object({ role });

const router = Router();
router.use(authenticate, authorize('admin'));
router.get('/', asyncHandler(async (req, res) => success(res, await service.listMappings())));
router.post('/', validate({ body: createBody }), asyncHandler(async (req, res) => success(res, await service.createMapping(req.body, req.user), 'Jabatan ditambahkan.', 201)));
router.patch('/:id', validate({ ...byId, body: updateBody }), asyncHandler(async (req, res) => success(res, await service.updateMapping(req.params.id, req.body, req.user), 'Pemetaan jabatan disimpan.')));
router.delete('/:id', validate(byId), asyncHandler(async (req, res) => success(res, await service.removeMapping(req.params.id, req.user), 'Jabatan dihapus dari daftar.')));
export default router;
