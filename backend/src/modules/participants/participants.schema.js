import { formDate, formId, z } from '../../config/zod.js';
import { PELANGGARAN_KATEGORI } from '../../config/letter-templates.js';
import { listQuery } from '../../utils/pagination.js';

const id = formId();
const date = formDate();
const phone = z.string().trim().min(1, { error: 'Wajib diisi.', abort: true }).min(8).max(20).regex(/^[0-9+\-\s]+$/, { message: 'Nomor HP hanya berisi angka.' });
const optionalPhone = z.union([z.literal(''), phone]).optional();
const status = z.enum(['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan']);
export const documentType = z.enum(['kartu_pelajar', 'kk', 'ktp', 'bpjs_tk', 'surat_pernyataan']);

export const idParams = z.object({ id });
export const documentParams = z.object({ id, type: documentType });
export const tokenParams = z.object({ token: z.string().min(20).max(200) });

const listFilters = {
  status: status.optional(),
  // Halaman PKL Berjalan (koreksi klien 2026-11-11): hanya peserta yang sedang atau akan PKL (Aktif dan Siap Mulai), seperti
  // tab PKL Berjalan di sheet klien. Data Diri PKL tetap semua status.
  lingkup: z.enum(['berjalan']).optional(),
  divisionId: id.optional(),
  workshopId: id.optional(),
  // Area workshop menurut nama (mis. WORKSHOP BENER): satu area tercatat sebagai workshop terpisah di tiap divisi,
  // jadi filter Master Data memilih nama, bukan id workshop satu divisi.
  area: z.string().trim().min(1).max(100).optional(),
  schoolId: id.optional(),
  majorId: id.optional(),
  // `belum_unggah` (2026-11-19): Menunggu Data yang belum mengunggah salah satu dokumen wajib, sama dengan angka Monitoring.
  dokumen: z.enum(['menunggu', 'belum_unggah', 'ditolak']).optional(),
  pembekalan: z.enum(['belum']).optional(),
  selesaiDalam: z.coerce.number().int().min(1).max(90).optional(),
  tanggalMasuk: date.optional(),
  // Rentang tanggal masuk dan asal data (pengajuan di sistem atau impor sheet) untuk filter Master Data.
  masukDari: date.optional(),
  masukSampai: date.optional(),
  asal: z.enum(['pengajuan', 'impor']).optional(),
  tahap: z.enum(['akan_masuk', 'segera_selesai', 'berjalan', 'selesai']).optional(),
  // Periode PKL (pengganti halaman Data PKL): YYYY = PKL Berjalan tahun itu, YYYY-MM = PKL Kunci periode cut-off.
  periode: z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, { message: 'Periode berformat YYYY (tahunan) atau YYYY-MM (cut-off).' }).optional(),
};
export const listParticipantsQuery = listQuery(['createdAt', 'updatedAt', 'nama', 'tanggalMasuk', 'tanggalSelesai', 'kodePeserta'], '-createdAt').extend(listFilters);
// Data Diri PKL memakai saringan dan halaman yang sama dengan PKL Berjalan.
export const dataDiriQuery = listParticipantsQuery;
// Unduhan Excel memakai filter yang sama dengan daftar Master Data, tanpa halaman.
// `kategori` mengunduh satu tab Data Diri PKL (kolom dasar dan kolom kategorinya); tanpa kategori semua kolom.
export const DATA_DIRI_KATEGORI = ['uang-saku', 'bpjs', 'sertifikat', 'dokumen'];
// `semua` (2026-11-13): seluruh kolom data diri dalam satu sheet, dari halaman Data Diri PKL.
export const exportParticipantsQuery = z.object({
  ...listFilters, search: z.string().trim().max(100).optional(), kategori: z.enum([...DATA_DIRI_KATEGORI, 'semua']).optional(),
});
export const participantStagesQuery = z.object({ search: z.string().trim().max(100).optional() });
// Dikembalikan wajib memilih jenis surat (template klien): ditarik instansi, pelanggaran, atau dikeluarkan (pemberhentian).
// Kategori pelanggaran (2026-11-12) menentukan kalimat surat pengembalian karena pelanggaran dan surat pemberhentian.
export const endBody = z.object({
  status: z.enum(['dikembalikan', 'mengundurkan_diri']),
  jenis: z.enum(['ditarik_instansi', 'pelanggaran', 'dikeluarkan']).optional(),
  kategori: z.enum(PELANGGARAN_KATEGORI).optional(),
  alasan: z.string().trim().min(1).max(1000),
}).refine((body) => body.status !== 'dikembalikan' || body.jenis, { path: ['jenis'], message: 'Pilih alasan pengembalian.' })
  .refine((body) => !['pelanggaran', 'dikeluarkan'].includes(body.jenis) || body.kategori, { path: ['kategori'], message: 'Pilih jenis pelanggaran.' });
export const extensionListQuery = listQuery(['createdAt', 'updatedAt'], '-createdAt').extend({
  status: z.enum(['diajukan', 'disetujui_divisi', 'disetujui', 'ditolak']).optional(),
  participantId: id.optional(),
});
export const extensionBody = z.object({ participantId: formId('Pilih peserta.'), alasan: z.string().trim().min(1).max(1000), tanggalSelesaiBaru: date });
export const rejectBody = z.object({ alasan: z.string().trim().min(1).max(1000) });
export const dbisActivationBody = z.object({ status: z.enum(['aktif', 'belum']) });

export const updateParticipantBody = z.object({
  tempatLahir: z.string().trim().min(1).max(100).optional(),
  tanggalLahir: date.optional(),
  alamat: z.string().trim().min(5).max(500).optional(),
  phone: phone.optional(),
  // .optional() di luar transform: field yang tidak dikirim tetap undefined dan tidak menimpa data lama.
  phoneWali: z.union([z.literal(''), phone]).transform((v) => v || null).optional(),
  tanggalMasuk: date.optional(),
  tanggalSelesai: date.optional(),
  divisionId: id.optional(),
  workshopId: id.nullable().optional(),
  // Catatan HRD di kolom Keterangan PKL Berjalan; kosong menghapus catatan.
  keterangan: z.string().trim().max(500).transform((v) => v || null).nullable().optional(),
  // Data diri yang dilengkapi HRD (kolom sheet DATA DIRI PKL, 2026-11-10); string kosong mengosongkan isian.
  nik: z.union([z.literal(''), z.string().trim().regex(/^\d{16}$/, { message: 'NIK berisi 16 angka.' })]).transform((v) => v || null).optional(),
  namaKtp: z.string().trim().max(120).transform((v) => v || null).optional(),
  email: z.union([z.literal(''), z.string().trim().toLowerCase().email({ message: 'Email tidak valid.' }).max(150)]).transform((v) => v || null).optional(),
  nisnNim: z.union([z.literal(''), z.string().trim().regex(/^[0-9A-Za-z.-]{4,30}$/, { message: 'NISN/NIM berisi 4 sampai 30 huruf atau angka.' })]).transform((v) => v || null).optional(),
  noRekening: z.union([z.literal(''), z.string().trim().regex(/^\d{6,20}$/, { message: 'Nomor rekening berisi 6 sampai 20 angka, tanpa spasi atau tanda.' })]).transform((v) => v || null).optional(),
  bankName: z.string().trim().max(100).transform((v) => v || null).optional(),
  namaPemilikRekening: z.string().trim().max(120).transform((v) => v || null).optional(),
  alasan: z.string().trim().max(1000).optional(),
}).refine((body) => Object.keys(body).some((k) => k !== 'alasan'), { message: 'Tidak ada perubahan yang dikirim.' });

export const verifyDocumentBody = z.object({ status: z.enum(['terverifikasi', 'ditolak']), note: z.string().trim().max(500).optional() });

// Isian surat pernyataan PKL (review klien butir 7): orang tua/wali dan pilihan uang saku.
const statementFields = {
  namaOrangTua: z.string().trim().min(1, { message: 'Isi nama orang tua atau wali.' }).max(120),
  pekerjaanOrangTua: z.string().trim().min(1, { message: 'Isi pekerjaan orang tua atau wali.' }).max(100),
  butuhUangSaku: z.enum(['ya', 'tidak'], { error: 'Pilih apakah Anda membutuhkan uang saku.' }),
  alasanUangSaku: z.string().trim().max(300).optional().default(''),
};

// Form publik dikirim multipart, jadi semua nilai teks datang sebagai string.
export const dataFormBody = z.object({
  tempatLahir: z.string().trim().min(1).max(100),
  tanggalLahir: date,
  alamat: z.string().trim().min(5, { message: 'Tulis alamat lengkap.' }).max(500),
  phone,
  phoneWali: optionalPhone,
  bankName: z.string().trim().min(1).max(100),
  noRekening: z.union([z.literal(''), z.string().trim().regex(/^\d{6,20}$/, { message: 'Nomor rekening berisi 6 sampai 20 angka, tanpa spasi atau tanda.' })]).optional(),
  namaPemilikRekening: z.string().trim().min(1).max(120),
  hubunganPemilik: z.enum(['sendiri', 'orang_tua'], { error: 'Pilih pemilik rekening: sendiri atau orang tua.' }),
  persetujuanWali: z.enum(['true', 'false', '']).optional().transform((v) => v === 'true'),
  // Opsional sejak 2026-11-13: kosong berarti tidak diubah (NIK tersimpan hanya ditampilkan tersamar).
  nik: z.union([z.literal(''), z.string().trim().regex(/^\d{16}$/, { message: 'NIK berisi 16 angka.' })]).optional(),
  nisnNim: z.union([z.literal(''), z.string().trim().regex(/^[0-9A-Za-z.-]{4,30}$/, { message: 'NISN/NIM berisi 4 sampai 30 huruf atau angka.' })]).optional(),
  ...statementFields,
});

// Isian surat pernyataan untuk pratinjau PDF dari form data diri (JSON), sebelum data dikirim.
export const statementPreviewBody = z.object({
  tempatLahir: z.string().trim().min(1, { message: 'Isi tempat lahir.' }).max(100),
  tanggalLahir: date,
  alamat: z.string().trim().min(5, { message: 'Tulis alamat lengkap.' }).max(500),
  ...statementFields,
});
