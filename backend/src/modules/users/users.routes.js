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
export default router;

// Persetujuan akun sekolah hasil registrasi mandiri (admin dan HRD).
export const schoolAccountsRouter = Router();
schoolAccountsRouter.use(authenticate, authorize('admin', 'hrd'));
schoolAccountsRouter.get('/', asyncHandler(controller.listPendingSchoolAccounts));
schoolAccountsRouter.post('/:id/approve', validate({ params: schema.idParams }), asyncHandler(controller.approveSchoolAccount));
schoolAccountsRouter.post('/:id/reject', validate({ params: schema.idParams, body: schema.rejectBody }), asyncHandler(controller.rejectSchoolAccount));
