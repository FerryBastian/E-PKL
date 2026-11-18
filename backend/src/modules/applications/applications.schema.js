import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const id = z.coerce.number().int().positive();
// Pilihan yang belum dipilih datang sebagai null/kosong lalu menjadi 0; pesannya harus menyebut apa yang perlu dipilih.
const pick = (message) => z.coerce.number().int().positive({ error: message });
const name = z.string().trim().min(1).max(120);
const email = z.string().trim().toLowerCase().email().max(254);
const phone = z.string().trim().min(8).max(20).regex(/^[0-9+\-\s]+$/, { message: 'Nomor HP hanya berisi angka.' });
const nisnNim = z.string().trim().min(5).max(20).regex(/^[0-9A-Za-z.-]+$/, { message: 'NISN/NIM hanya berisi angka atau huruf.' });

export const studentFields = { nama: name, majorId: pick('Pilih jurusan.'), nisnNim, email, phone };

export const idParams = z.object({ id });
export const listApplicationsQuery = listQuery(['submittedAt', 'createdAt'], '-submittedAt').extend({ requestId: id.optional() });
// Pengajuan oleh akun pemohon (guru, BKK, bagian kerja sama); instansinya diambil dari akun, bukan dari isian.
export const schoolApplicationBody = z.object({
  requestId: pick('Pilih program PKL.'),
  contactName: name,
  contactEmail: email,
  contactPhone: phone,
  suratFileId: pick('Unggah surat pengajuan resmi dari sekolah.'),
  students: z.array(z.object(studentFields)).min(1).max(50),
});
export const tokenParams = z.object({ token: z.string().min(20).max(200) });
