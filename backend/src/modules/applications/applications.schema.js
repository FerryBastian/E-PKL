import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const id = z.coerce.number().int().positive();
const name = z.string().trim().min(1).max(120);
const email = z.string().trim().toLowerCase().email().max(254);
const phone = z.string().trim().min(8).max(20).regex(/^[0-9+\-\s]+$/, { message: 'Nomor HP hanya berisi angka.' });
const nisnNim = z.string().trim().min(5).max(20).regex(/^[0-9A-Za-z.-]+$/, { message: 'NISN/NIM hanya berisi angka atau huruf.' });

export const studentFields = { nama: name, majorId: id, nisnNim, email, phone };

export const idParams = z.object({ id });
export const listApplicationsQuery = listQuery(['submittedAt', 'createdAt'], '-submittedAt').extend({ requestId: id.optional() });
export const schoolApplicationBody = z.object({
  requestId: id,
  contactName: name,
  contactEmail: email,
  contactPhone: phone,
  suratFileId: id,
  students: z.array(z.object(studentFields)).min(1).max(50),
});
// Jalur siswa mandiri dikirim sebagai multipart, jadi semua nilai datang sebagai string.
export const studentApplicationBody = z.object({ requestId: id, schoolId: id, ...studentFields });
export const tokenParams = z.object({ token: z.string().min(20).max(200) });
