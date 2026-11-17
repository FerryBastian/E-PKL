import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { accountApplyLimiter, accountProfileLimiter, publicLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { success } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as institutions from '../institutions/institutions.service.js';
import { detailQuery, searchQuery } from '../institutions/institutions.schema.js';
import * as schema from './students.schema.js';
import * as service from './students.service.js';

// Akun mahasiswa yang melamar sendiri (2026-11-11). Dipasang sebelum '/my' supaya tidak tertangkap router instansi.
const router = Router();
router.use(authenticate);
// Akun Google baru (pemohon tanpa instansi) memilih menjadi mahasiswa; sesi lalu diperbarui lewat /auth/refresh.
router.post('/akun', authorize('pemohon'), validate({ body: schema.accountTypeBody }), asyncHandler(async (req, res) => success(res, await service.becomeStudent(req.user, req.body.jenis), req.body.jenis === 'siswa' ? 'Akun Anda sekarang akun siswa yang mendaftar sendiri.' : 'Akun Anda sekarang akun mahasiswa.')));

router.use(authorize('mahasiswa'));
// Salah pilih jenis akun: kembali menjadi akun tanpa instansi selama belum pernah mendaftar (2026-11-17).
router.post('/akun/batal', asyncHandler(async (req, res) => success(res, await service.cancelStudentAccount(req.user), 'Pilihan jenis akun dibatalkan.')));
router.get('/profil', asyncHandler(async (req, res) => success(res, await service.getProfile(req.user))));
router.put('/profil', accountProfileLimiter, validate({ body: schema.profileBody }), asyncHandler(async (req, res) => success(res, await service.saveProfile(req.user, req.body), 'Profil disimpan.')));
// Pencarian kampus memakai sumber data luar (sebagian berbayar), jadi dibatasi seperti endpoint publik.
router.get('/kampus/search', publicLimiter, validate({ query: searchQuery }), asyncHandler(async (req, res) => success(res, await institutions.search(req.validatedQuery))));
router.get('/kampus/detail', publicLimiter, validate({ query: detailQuery }), asyncHandler(async (req, res) => success(res, await institutions.detail(req.validatedQuery))));
router.get('/lamaran', asyncHandler(async (req, res) => success(res, await service.listApplications(req.user))));
router.post('/lamaran', accountApplyLimiter, validate({ body: schema.applyBody }), asyncHandler(async (req, res) => success(res, await service.apply(req.user, req.body), 'Lamaran terkirim.', 201)));
router.get('/lamaran/:id/sertifikat', validate({ params: schema.idParams }), asyncHandler(async (req, res) => {
  const { file, absolutePath } = await service.certificate(req.user, req.params.id);
  res.set({ 'Content-Type': file.mime, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`, 'Cache-Control': 'private, no-store' });
  res.sendFile(absolutePath);
}));
export default router;
