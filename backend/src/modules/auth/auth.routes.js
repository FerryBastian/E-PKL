import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { loginLimiter, passwordResetLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './auth.controller.js';
import * as schema from './auth.schema.js';

const router = Router();
router.post('/login', loginLimiter, validate({ body: schema.loginBody }), asyncHandler(controller.login));
router.post('/refresh', asyncHandler(controller.refresh));
router.post('/logout', asyncHandler(controller.logout));
router.get('/me', authenticate, asyncHandler(controller.me));
router.post('/forgot-password', passwordResetLimiter, validate({ body: schema.forgotPasswordBody }), asyncHandler(controller.forgotPassword));
router.post('/reset-password', passwordResetLimiter, validate({ body: schema.resetPasswordBody }), asyncHandler(controller.resetPassword));
router.post('/register-sekolah', passwordResetLimiter, validate({ body: schema.registerSchoolBody }), asyncHandler(controller.registerSchool));
router.post('/verify-email', passwordResetLimiter, validate({ body: schema.tokenBody }), asyncHandler(controller.verifyEmail));
export default router;
