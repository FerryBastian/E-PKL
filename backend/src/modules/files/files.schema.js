import { z } from '../../config/zod.js';

export const fileCategories = ['surat_pengajuan', 'mou', 'proposal_mou', 'dokumen_peserta', 'surat', 'sertifikat', 'lainnya'];
export const uploadBody = z.object({ category: z.enum(fileCategories).default('lainnya') });
export const idParams = z.object({ id: z.coerce.number().int().positive() });
