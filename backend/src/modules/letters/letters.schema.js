import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const templateTypeParams = z.object({ type: z.enum(['permohonan', 'balasan', 'pengembalian', 'keterangan_pkl', 'perpanjangan']) });
export const templateBody = z.object({
  perihal: z.string().trim().min(5).max(200),
  body: z.string().trim().min(20).max(8000),
});
export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const listLettersQuery = listQuery(['createdAt', 'tanggal', 'nomor', 'antrean'], '-createdAt').extend({
  type: z.enum(['permohonan', 'balasan', 'pengembalian', 'keterangan_pkl', 'perpanjangan']).optional(),
  status: z.enum(['draft', 'diperiksa', 'disetujui', 'terkirim']).optional(),
  participantId: z.coerce.number().int().positive().optional(),
});
export const generateBody = z.discriminatedUnion('type', [
  z.object({ type: z.literal('permohonan'), schoolId: z.coerce.number().int().positive(), requestId: z.coerce.number().int().positive() }),
  z.object({ type: z.literal('keterangan_pkl'), participantId: z.coerce.number().int().positive() }),
]);
export const bulkBody = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1, { message: 'Pilih minimal satu surat.' }).max(50, { message: 'Maksimal 50 surat sekali proses.' })
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Ada surat yang terpilih dua kali.' }),
});
