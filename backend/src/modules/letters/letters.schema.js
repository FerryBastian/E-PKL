import { z } from '../../config/zod.js';
import { letterTypes } from '../../config/letter-templates.js';
import { listQuery } from '../../utils/pagination.js';

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const listLettersQuery = listQuery(['createdAt', 'tanggal', 'nomor', 'antrean'], '-createdAt').extend({
  type: z.enum(letterTypes).optional(),
  status: z.enum(['draft', 'diperiksa', 'disetujui', 'terkirim']).optional(),
  participantId: z.coerce.number().int().positive().optional(),
});
export const generateBody = z.discriminatedUnion('type', [
  // Beberapa kuota sekaligus (2026-11-16); `requestId` satu kuota tetap diterima untuk pemanggil lama.
  z.object({
    type: z.literal('permohonan'), schoolId: z.coerce.number().int().positive(),
    requestIds: z.array(z.coerce.number().int().positive()).min(1, { message: 'Pilih minimal satu kebutuhan PKL.' }).max(20, { message: 'Maksimal 20 kebutuhan PKL dalam satu surat.' })
      .refine((ids) => new Set(ids).size === ids.length, { message: 'Ada kebutuhan PKL yang terpilih dua kali.' }).optional(),
    requestId: z.coerce.number().int().positive().optional(),
  }),
  z.object({ type: z.literal('keterangan_pkl'), participantId: z.coerce.number().int().positive() }),
]);
export const bulkBody = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1, { message: 'Pilih minimal satu surat.' }).max(50, { message: 'Maksimal 50 surat sekali proses.' })
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Ada surat yang terpilih dua kali.' }),
});
