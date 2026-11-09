import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './notifications.controller.js';
import * as schema from './notifications.schema.js';

const router = Router();
router.use(authenticate, authorize('admin', 'hrd'));
router.get('/outbox', validate({ query: schema.listOutboxQuery }), asyncHandler(controller.list));
router.post('/test-email', authorize('admin'), validate({ body: schema.testEmailBody }), asyncHandler(controller.testEmail));
router.post('/test-whatsapp', authorize('admin'), validate({ body: schema.testWhatsappBody }), asyncHandler(controller.testWhatsapp));
router.post('/:id/retry', validate({ params: schema.idParams }), asyncHandler(controller.retry));
export default router;
