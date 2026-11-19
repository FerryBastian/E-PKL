import { formDate, formId, z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const id = formId();
const text = (max) => z.string().trim().max(max);
const optionalText = (max) => text(max).transform((value) => value || null).nullable().optional();
const date = formDate();
const schoolType = z.enum(['smk', 'sma', 'universitas', 'politeknik', 'lainnya']);

export const idParams = z.object({ id });

export const listSchoolsQuery = listQuery(['name', 'createdAt'], 'name').extend({
  type: schoolType.optional(),
  mou: z.enum(['aktif', 'akan_berakhir', 'tidak_aktif']).optional(),
  // `berjalan` (2026-11-19): punya peserta Menunggu Data sampai Aktif di perusahaan aktif, sama dengan angka Monitoring.
  peserta: z.enum(['berjalan']).optional(),
});
const schoolFields = {
  name: text(200).min(1),
  type: schoolType,
  address: optionalText(500),
  contactName: optionalText(120),
  contactEmail: z.union([z.literal(''), z.string().trim().toLowerCase().email().max(254)]).transform((value) => value || null).nullable().optional(),
  // Nomor telepon kontak: angka dan tanda pemisah saja (audit 2026-11-19: dulu huruf pun tersimpan).
  contactPhone: text(30).regex(/^[0-9+\-\s().]*$/, { message: 'Nomor telepon hanya berisi angka.' }).transform((value) => value || null).nullable().optional(),
};
export const createSchoolBody = z.object(schoolFields);
export const updateSchoolBody = z.object(schoolFields).partial()
  .refine((body) => Object.keys(body).length > 0, { message: 'Tidak ada perubahan yang dikirim.' });

const mouFields = {
  nomor: optionalText(100),
  tanggalMulai: date.nullable().optional(),
  tanggalBerakhir: date.nullable().optional(),
  fileId: id.nullable().optional(),
};
export const createMouBody = z.object(mouFields);
export const updateMouBody = z.object(mouFields).refine((body) => Object.keys(body).length > 0, { message: 'Tidak ada perubahan yang dikirim.' });
export const archiveMouBody = z.object({ alasan: optionalText(500) });
export const rejectMouBody = z.object({ alasan: z.string().trim().min(5, { error: 'Tulis alasan penolakan minimal 5 karakter.' }).max(1000) });
export const pendingMouQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });
// Unggahan instansi: file, nomor, dan masa berlaku wajib, supaya HRD tinggal mencocokkan dengan dokumennya.
export const institutionMouBody = z.object({
  fileId: formId('Pilih file MOU.'),
  nomor: z.string().trim().min(1, { error: 'Isi nomor MOU.' }).max(100),
  tanggalMulai: date,
  tanggalBerakhir: date,
});
export const expiringQuery = z.object({ days: z.coerce.number().int().min(1).max(365).default(90) });

const proposalStatus = z.enum(['draft', 'review_internal', 'dikirim', 'direspons', 'pembahasan', 'final', 'ditandatangani']);
export const listProposalsQuery = listQuery(['createdAt', 'updatedAt', 'status'], '-updatedAt').extend({
  status: proposalStatus.optional(),
  schoolId: id.optional(),
});
export const createProposalBody = z.object({
  schoolId: id,
  judul: text(200).min(1),
  fileId: id.nullable().optional(),
  catatan: optionalText(2000),
});
export const updateProposalBody = z.object({
  judul: text(200).min(1).optional(),
  fileId: id.nullable().optional(),
  catatan: optionalText(2000),
}).refine((body) => Object.keys(body).length > 0, { message: 'Tidak ada perubahan yang dikirim.' });
export const noteBody = z.object({ catatan: text(2000).min(1) });
export const transitionBody = z.object({
  to: proposalStatus,
  catatan: optionalText(2000),
  mou: z.object(mouFields).optional(),
});
