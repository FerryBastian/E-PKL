import { formId, z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const id = formId();
// Pilihan yang belum dipilih: pesannya menyebut apa yang perlu dipilih.
const pick = (message) => formId(message);
const name = z.string().trim().min(1).max(120);
const email = z.string().trim().toLowerCase().min(1, { error: 'Wajib diisi.', abort: true }).email().max(254);
// Isian kosong cukup "Wajib diisi."; aturan format baru dicek bila ada isinya.
const phone = z.string().trim().min(1, { error: 'Wajib diisi.', abort: true }).min(8).max(20).regex(/^[0-9+\-\s]+$/, { message: 'Nomor HP hanya berisi angka.' });
const nisnNim = z.string().trim().min(1, { error: 'Wajib diisi.', abort: true }).min(5).max(20).regex(/^[0-9A-Za-z.-]+$/, { message: 'NISN/NIM hanya berisi angka atau huruf.' });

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
// Pelamar yang didaftarkan HRD langsung di program yang sudah ditutup (persetujuan klien 2026-11-20).
export const hrdApplicantBody = z.object({
  ...studentFields,
  schoolId: pick('Pilih sekolah atau kampus.'),
  suratFileId: pick('Unggah surat pengajuan dari sekolah atau kampus.'),
});
