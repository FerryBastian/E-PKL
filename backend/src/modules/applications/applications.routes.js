import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { accountApplyLimiter } from '../../middleware/rate-limit.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './applications.controller.js';
import * as schema from './applications.schema.js';

const router = Router();
router.use(authenticate, authorize('admin', 'hrd', 'pemohon'));
router.get('/', validate({ query: schema.listApplicationsQuery }), asyncHandler(controller.list));
router.post('/', authorize('pemohon'), accountApplyLimiter, validate({ body: schema.schoolApplicationBody }), asyncHandler(controller.createBySchool));
router.get('/:id', validate({ params: schema.idParams }), asyncHandler(controller.get));
export default router;
