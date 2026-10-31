import { z } from '../../config/zod.js';
import { isDateString } from '../../utils/dates.js';
import { listQuery } from '../../utils/pagination.js';

const id = z.coerce.number().int().positive();
const date = z.string().refine(isDateString, { message: 'Tanggal tidak valid.' });

export const idParams = z.object({ id });
export const listApplicantsQuery = listQuery(['submittedAt', 'nama', 'status', 'createdAt'], 'submittedAt').extend({
  status: z.enum(['pengajuan_masuk', 'interview', 'diterima', 'ditolak']).optional(),
  requestId: id.optional(),
  divisionId: id.optional(),
  schoolId: id.optional(),
  majorId: id.optional(),
  periode: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Periode berformat YYYY-MM.' }).optional(),
});
export const scheduleBody = z.object({
  scheduledAt: z.string().datetime({ offset: true, message: 'Tanggal dan jam tidak valid.' }),
  zoomUrl: z.string().trim().url({ message: 'Masukkan tautan Zoom lengkap, diawali https://.' }).max(500)
    .refine((value) => value.startsWith('https://'), { message: 'Masukkan tautan Zoom lengkap, diawali https://.' }),
  catatan: z.string().trim().max(1000).optional(),
});
export const attendanceBody = z.object({ status: z.enum(['hadir', 'tidak_hadir']), catatan: z.string().trim().max(1000).optional() });
export const acceptBody = z.object({
  divisionId: id,
  workshopId: id.nullable().optional(),
  tanggalMasuk: date,
  tanggalSelesai: date,
});
export const rejectBody = z.object({ alasan: z.string().trim().min(1).max(1000) });
