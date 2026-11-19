import { Router } from 'express';
import { publicLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { z } from '../../config/zod.js';
import { success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as applications from '../applications/applications.controller.js';
import * as applicationSchema from '../applications/applications.schema.js';
import * as settings from '../references/settings.service.js';
import * as service from './public.service.js';
import { enterCompany } from '../../utils/company-context.js';
import * as companies from '../companies/companies.service.js';

const quotaQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).optional(),
  divisionId: z.coerce.number().int().positive().optional(),
  majorId: z.coerce.number().int().positive().optional(),
  // Saring menurut sasaran kuota: `mahasiswa` = kuota mahasiswa dan semua, `sekolah` = kuota SMK/SMA dan semua.
  sasaran: z.enum(['sekolah', 'mahasiswa']).optional(),
});
const idParams = z.object({ id: z.coerce.number().int().positive() });

// Tanpa login; dibatasi rate limit karena terbuka untuk umum.
const router = Router();
router.use(publicLimiter);
// Portal publik memuat lowongan dan divisi semua perusahaan (docs/multi-perusahaan.md); ?perusahaan=dtech|bmi menyaringnya
// ke satu perusahaan, mis. saat pengunjung memilih penyaring Perusahaan.
router.use(asyncHandler(async (req, res, next) => {
  const kode = typeof req.query.perusahaan === 'string' ? req.query.perusahaan : null;
  if (kode) enterCompany((await companies.byKode(kode)).id);
  next();
}));
const companiesQuery = z.object({ sasaran: z.enum(['sekolah', 'mahasiswa']).optional() });
router.get('/companies', validate({ query: companiesQuery }), asyncHandler(async (req, res) => success(res, await service.listCompanies(req.validatedQuery))));
router.get('/quotas', validate({ query: quotaQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.listQuotas(req.validatedQuery);
  successList(res, items, meta);
}));
router.get('/quotas/filters', asyncHandler(async (req, res) => success(res, await service.quotaFilters())));
router.get('/quotas/:id', validate({ params: idParams }), asyncHandler(async (req, res) => success(res, await service.getQuota(req.params.id))));
router.get('/company', asyncHandler(async (req, res) => success(res, await service.companyProfile())));
router.get('/contact', asyncHandler(async (req, res) => success(res, await service.hrdContacts())));
router.get('/divisions', asyncHandler(async (req, res) => success(res, await service.listDivisions())));
router.get('/upload-rules', asyncHandler(async (req, res) => success(res, await settings.uploadRules())));
router.get('/status/:token', validate({ params: applicationSchema.tokenParams }), asyncHandler(applications.statusByToken));
router.get('/status/:token/certificate', validate({ params: applicationSchema.tokenParams }), asyncHandler(applications.certificateByToken));
export default router;
