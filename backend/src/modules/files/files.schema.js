import { z } from '../../config/zod.js';

// cv, ktm, transkrip: berkas profil mahasiswa yang melamar sendiri (2026-11-11); surat pengantar kampusnya memakai surat_pengajuan.
export const fileCategories = ['surat_pengajuan', 'mou', 'proposal_mou', 'dokumen_peserta', 'surat', 'sertifikat', 'cv', 'ktm', 'transkrip', 'lainnya'];
export const uploadBody = z.object({ category: z.enum(fileCategories).default('lainnya') });
export const idParams = z.object({ id: z.coerce.number().int().positive() });
