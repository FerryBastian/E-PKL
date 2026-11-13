import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { singleFile } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { accountUploadLimiter } from '../../middleware/rate-limit.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './files.controller.js';
import * as schema from './files.schema.js';

const router = Router();
router.post('/', authenticate, accountUploadLimiter, singleFile('file'), validate({ body: schema.uploadBody }), asyncHandler(controller.upload));
router.get('/:id', authenticate, validate({ params: schema.idParams }), asyncHandler(controller.download));
export default router;
