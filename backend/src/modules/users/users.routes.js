import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './users.controller.js';
import * as schema from './users.schema.js';

const router = Router();
router.use(authenticate, authorize('admin'));
router.get('/', validate({ query: schema.listUsersQuery }), asyncHandler(controller.list));
router.post('/', validate({ body: schema.createUserBody }), asyncHandler(controller.create));
router.patch('/:id', validate({ params: schema.idParams, body: schema.updateUserBody }), asyncHandler(controller.update));
router.post('/:id/password-link', validate({ params: schema.idParams }), asyncHandler(controller.resendPasswordLink));
// Hapus permanen hanya untuk akun tanpa jejak kerja; akun berdata dinonaktifkan lewat PATCH (isActive false).
router.delete('/:id', validate({ params: schema.idParams }), asyncHandler(controller.remove));
export default router;

