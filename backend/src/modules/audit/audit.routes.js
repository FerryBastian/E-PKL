import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './audit.controller.js';
import * as schema from './audit.schema.js';

const router = Router();
router.get('/', authenticate, authorize('admin', 'hrd'), validate({ query: schema.listAuditQuery }), asyncHandler(controller.list));
export default router;
