import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { publicLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as mou from '../schools/mou.service.js';
import { institutionMouBody } from '../schools/schools.schema.js';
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
// MOU instansi: diunggah instansi, diperiksa HRD (keputusan pengguna 2026-11-02).
router.get('/mou', asyncHandler(async (req, res) => success(res, await mou.listForInstitution(req.user))));
router.post('/mou', validate({ body: institutionMouBody }), asyncHandler(async (req, res) => success(res, await mou.submitByInstitution(req.user, req.body), 'MOU dikirim ke HRD untuk diperiksa.', 201)));
export default router;
