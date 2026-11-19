import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { z } from '../../config/zod.js';
import * as service from './inbox.service.js';

const listQuery = z.object({ sebelum: z.coerce.number().int().positive().optional() });
const idParams = z.object({ id: z.coerce.number().int().positive() });

// Notifikasi di aplikasi milik akun yang sedang masuk, semua peran.
const router = Router();
router.use(authenticate);
router.get('/', validate({ query: listQuery }), asyncHandler(async (req, res) => success(res, await service.list(req.user, req.validatedQuery))));
router.get('/unread', asyncHandler(async (req, res) => success(res, await service.unread(req.user))));
router.post('/read-all', asyncHandler(async (req, res) => success(res, await service.markAllRead(req.user))));
router.post('/:id/read', validate({ params: idParams }), asyncHandler(async (req, res) => success(res, await service.markRead(req.params.id, req.user))));
export default router;
