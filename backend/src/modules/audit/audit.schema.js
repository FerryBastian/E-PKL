import { formDate, z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const date = formDate();

export const listAuditQuery = listQuery(['createdAt', 'entity', 'action']).extend({
  entity: z.string().max(50).optional(),
  // Kode tindakan dan jenis data yang labelnya cocok dengan kata kunci di layar (dipisah koma), supaya pencarian
  // "Disetujui" menemukan tindakan `approve` (audit 2026-11-19).
  aksi: z.string().max(1000).optional().transform((v) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 50) : [])),
  jenis: z.string().max(1000).optional().transform((v) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 50) : [])),
  entityId: z.coerce.number().int().positive().optional(),
  userId: z.coerce.number().int().positive().optional(),
  from: date.optional(),
  to: date.optional(),
}).refine((q) => !q.from || !q.to || q.from <= q.to, { message: 'Tanggal akhir harus sama dengan atau setelah tanggal awal.', path: ['to'] });
