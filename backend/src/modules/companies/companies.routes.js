import { Router } from 'express';
import { z } from '../../config/zod.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as service from './companies.service.js';

// Identitas perusahaan aktif (docs/multi-perusahaan.md): dipakai kop surat, sertifikat, dan portal. Superadmin mengubahnya
// untuk perusahaan yang sedang dipilih; HRD membaca milik perusahaannya.
const text = (max, message) => z.string().trim().min(1, { error: message }).max(max);
const updateBody = z.object({
  nama: text(120, 'Isi nama perusahaan.'),
  namaSingkat: text(20, 'Isi nama singkat.'),
  alamat: text(300, 'Isi alamat.'),
  kota: text(60, 'Isi kota.'),
  mapsUrl: z.string().trim().url({ error: 'Tautan peta harus alamat web lengkap.' }).startsWith('https://').max(300).nullable().optional(),
  penandaTangan: text(120, 'Isi nama penanda tangan surat.'),
  jabatanPenandaTangan: text(120, 'Isi jabatan penanda tangan.'),
});

const router = Router();
router.use(authenticate, authorize('admin', 'hrd'));
router.get('/active', asyncHandler(async (req, res) => success(res, await service.getActive())));
router.patch('/active', authorize('admin'), validate({ body: updateBody }), asyncHandler(async (req, res) => success(res, await service.updateActive(req.body, req.user), 'Identitas perusahaan disimpan.')));
export default router;
