import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './applications.controller.js';
import * as schema from './applications.schema.js';

const router = Router();
router.use(authenticate, authorize('admin', 'hrd', 'sekolah'));
router.get('/', validate({ query: schema.listApplicationsQuery }), asyncHandler(controller.list));
router.post('/', authorize('sekolah'), validate({ body: schema.schoolApplicationBody }), asyncHandler(controller.createBySchool));
router.get('/:id', validate({ params: schema.idParams }), asyncHandler(controller.get));
export default router;
