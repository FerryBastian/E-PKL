import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './settings.controller.js';
import * as schema from './settings.schema.js';

const router = Router();
router.get('/upload-rules', authenticate, asyncHandler(controller.uploadRules));
router.get('/', authenticate, authorize('admin', 'hrd'), asyncHandler(controller.list));
router.patch('/:key', authenticate, authorize('admin'), validate({ params: schema.keyParams, body: schema.updateBody }), asyncHandler(controller.update));
export default router;
