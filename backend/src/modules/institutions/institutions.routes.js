import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { publicLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './institutions.schema.js';
import * as service from './institutions.service.js';

// Akun pemohon: identitas instansi milik akun dan pencarian data sekolah/kampus untuk mengisinya.
const router = Router();
router.use(authenticate, authorize('pemohon'));
router.get('/institution', asyncHandler(async (req, res) => success(res, await service.getMine(req.user))));
router.put('/institution', validate({ body: schema.institutionBody }), asyncHandler(async (req, res) => success(res, await service.setMine(req.user, req.body), 'Identitas instansi disimpan.')));
// Pencarian memakai sumber data luar (sebagian berbayar), jadi dibatasi seperti endpoint publik.
router.get('/institution/search', publicLimiter, validate({ query: schema.searchQuery }), asyncHandler(async (req, res) => success(res, await service.search(req.query))));
router.get('/institution/detail', publicLimiter, validate({ query: schema.detailQuery }), asyncHandler(async (req, res) => success(res, await service.detail(req.query))));
export default router;
