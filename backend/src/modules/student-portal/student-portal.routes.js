import { Router } from 'express';
import { z } from '../../config/zod.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { passwordResetLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as service from './student-portal.service.js';

const byId = { params: z.object({ id: z.coerce.number().int().positive() }) };

// Portal akun siswa: hanya pengajuan yang tertaut ke akun yang sedang masuk.
const router = Router();
router.use(authenticate, authorize('siswa'));
router.get('/profile', asyncHandler(async (req, res) => success(res, await service.applicantProfile(req.user))));
router.get('/applications', asyncHandler(async (req, res) => success(res, await service.listMine(req.user))));
// Memakai batas permintaan yang sama dengan lupa kata sandi karena setiap panggilan mengirim email.
router.post('/applications/:id/data-link', passwordResetLimiter, validate(byId), asyncHandler(async (req, res) => success(res, await service.requestDataLink(req.params.id, req.user), 'Tautan form data diri dikirim ke email Anda.')));
export default router;
