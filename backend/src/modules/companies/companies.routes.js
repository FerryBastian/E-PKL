import { Router } from 'express';
import { z } from '../../config/zod.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { singleFile } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as service from './companies.service.js';

// Identitas perusahaan aktif (docs/multi-perusahaan.md): dipakai kop surat, sertifikat, dan portal. Superadmin mengubahnya
// untuk perusahaan yang sedang dipilih; HRD membaca milik perusahaannya.
const text = (max, message) => z.string().trim().min(1, { error: message }).max(max);
const optionalText = (max) => z.string().trim().max(max).transform((value) => value || null).nullable().optional();
const updateBody = z.object({
  nama: text(120, 'Isi nama perusahaan.'),
  namaSingkat: text(20, 'Isi nama singkat.'),
  alamat: text(300, 'Isi alamat.'),
  kota: text(60, 'Isi kota.'),
  mapsUrl: z.string().trim().url({ error: 'Tautan peta harus alamat web lengkap.' }).startsWith('https://').max(300).nullable().optional(),
  // Kontak di kop sertifikat; kosong berarti memakai kontak HRD di Pengaturan.
  telepon: optionalText(40),
  email: z.string().trim().email({ error: 'Email tidak valid.' }).max(120).or(z.literal('')).transform((value) => value || null).nullable().optional(),
  penandaTangan: text(120, 'Isi nama penanda tangan surat.'),
  jabatanPenandaTangan: text(120, 'Isi jabatan penanda tangan.'),
  // Sertifikat PKL: kosong berarti memakai penanda tangan surat; kode formulir dicetak di pojok kanan bawah.
  penandaTanganSertifikat: optionalText(120),
  jabatanPenandaTanganSertifikat: optionalText(120),
  kodeFormulirSertifikat: optionalText(40),
  kodeFormulirPernyataan: optionalText(40),
  // Detail lowongan publik: profil singkat perusahaan dan fasilitas PKL (satu butir per baris).
  tentang: optionalText(1000),
  fasilitasPkl: optionalText(1000),
});
const imageParams = z.object({ jenis: z.enum(Object.keys(service.IMAGE_FIELDS)) });
// Format nomor per jenis surat dan sertifikat; wajib memuat urutan {nomor} (3 digit) atau {nomor4}.
const numberFormat = z.string().trim().min(5, { error: 'Isi format nomor.' }).max(80)
  .refine((value) => value.includes('{nomor}') || value.includes('{nomor4}'), { error: 'Format wajib memuat {nomor} atau {nomor4}.' });
const numberFormatsBody = z.object(Object.fromEntries(service.NUMBER_TYPES.map((jenis) => [jenis, numberFormat])));

const router = Router();
router.use(authenticate, authorize('admin', 'hrd'));
router.get('/active', asyncHandler(async (req, res) => success(res, await service.getActive())));
router.patch('/active', authorize('admin'), validate({ body: updateBody }), asyncHandler(async (req, res) => success(res, await service.updateActive(req.body, req.user), 'Identitas perusahaan disimpan.')));
router.put('/active/number-formats', authorize('admin'), validate({ body: numberFormatsBody }),
  asyncHandler(async (req, res) => success(res, await service.setNumberFormats(req.body, req.user), 'Format nomor disimpan.')));
router.put('/active/images/:jenis', authorize('admin'), singleFile(), validate({ params: imageParams }),
  asyncHandler(async (req, res) => success(res, await service.setImage(req.params.jenis, req.file, req.user), 'Gambar disimpan.')));
router.delete('/active/images/:jenis', authorize('admin'), validate({ params: imageParams }),
  asyncHandler(async (req, res) => success(res, await service.removeImage(req.params.jenis, req.user), 'Gambar dihapus.')));
export default router;
