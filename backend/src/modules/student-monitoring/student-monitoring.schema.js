import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const listStudentsQuery = listQuery(['nama', 'tanggalMasuk', 'tanggalSelesai'], 'nama').extend({
  // `berhenti`: dikembalikan atau mengundurkan diri; `semua`: seluruh riwayat (2026-11-12).
  status: z.enum(['aktif', 'selesai', 'berhenti', 'semua']).default('aktif'),
});
export const activityQuery = z.object({
  bulan: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: 'Bulan harus berformat YYYY-MM.' }).optional(),
});
export const recapQuery = z.object({
  // `semua`: seluruh periode sejak siswa instansi pertama kali PKL sampai periode berjalan.
  periode: z.union([z.literal('semua'), z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: 'Periode harus berformat YYYY-MM atau semua.' })]).optional(),
});
