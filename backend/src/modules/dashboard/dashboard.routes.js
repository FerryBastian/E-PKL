import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as service from './dashboard.service.js';

const router = Router();
router.get('/summary', authenticate, authorize('admin', 'hrd'), asyncHandler(async (req, res) => success(res, await service.summary())));
export default router;
