import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as service from './dashboard.service.js';
import { tasks } from './tasks.service.js';

const router = Router();
router.get('/summary', authenticate, authorize('admin', 'hrd'), asyncHandler(async (req, res) => success(res, await service.summary())));
// Jumlah tugas tertunda per menu untuk penanda sidebar; peran tanpa antrean mendapat objek kosong.
router.get('/tasks', authenticate, asyncHandler(async (req, res) => success(res, await tasks(req.user))));
export default router;
