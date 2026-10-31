import { Router } from 'express';
import { prisma } from '../../config/prisma.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';

const router = Router();
// Also queries PostgreSQL, so a wrong DATABASE_URL shows up here instead of on the first real request.
router.get('/', asyncHandler(async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  success(res, { status: 'ok', database: 'ok' });
}));
export default router;
