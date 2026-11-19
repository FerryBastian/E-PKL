import { formDate, formId, formNumber, z } from '../../config/zod.js';
import { institutionBody } from '../institutions/institutions.schema.js';

const id = formId();
const date = formDate();
const optionalId = id.nullable().optional();
const optionalText = (max) => z.string().trim().max(max).transform((value) => value || null).nullable().optional();

export const idParams = z.object({ id });

// Akun Google baru memilih menjadi pelamar mandiri (mahasiswa, atau siswa SMK/SMA sejak 2026-11-17) sebelum mengisi
// identitas instansi. Keduanya berperan `mahasiswa`; kategorinya disimpan di profil.
export const accountTypeBody = z.object({ jenis: z.enum(['mahasiswa', 'siswa']) });

const phone = (label) => z.string().trim().min(1, { error: 'Wajib diisi.', abort: true }).min(8, { message: `Tulis ${label} minimal 8 angka.` }).max(20)
  .regex(/^[0-9+\-\s()]+$/, { message: `${label[0].toUpperCase()}${label.slice(1)} hanya berisi angka.` });
const common = {
  nama: z.string().trim().min(2, { message: 'Tulis nama lengkap.' }).max(120),
  majorId: id,
  phone: z.string().trim().min(1, { error: 'Wajib diisi.', abort: true }).min(8).max(20).regex(/^[0-9+\-\s]+$/, { message: 'Nomor HP hanya berisi angka.' }),
  // Nomor telepon instansi yang bisa dihubungi terkait PKL (2026-11-17), untuk siswa dan mahasiswa.
  teleponInstansi: phone('nomor telepon'),
};

// Profil pelamar mandiri. Instansi memakai isian identitas instansi (hasil pencarian atau manual).
// - Mahasiswa: kampus, NIM, jenjang, semester, IPK opsional, CV dan KTM (dicek saat melamar supaya profil bisa disimpan
//   bertahap), transkrip dan portofolio opsional, pernyataan masih mahasiswa aktif.
// - Siswa SMK/SMA (2026-11-17, isian dibuat ringkas): sekolah, NISN, jurusan, kelas, nama guru pembimbing, pernyataan
//   masih siswa aktif. Dokumen diminta setelah diterima lewat form data diri.
const mahasiswaProfile = z.object({
  ...common,
  kategori: z.literal('mahasiswa').default('mahasiswa'),
  nim: z.string().trim().regex(/^[0-9A-Za-z./-]{4,30}$/, { message: 'NIM berisi 4 sampai 30 huruf atau angka.' }),
  kampus: institutionBody.extend({ type: z.enum(['universitas', 'politeknik', 'lainnya'], { error: 'Pilih jenis kampus.' }) }),
  jenjang: z.enum(['d3', 'd4', 's1', 's2'], { error: 'Pilih jenjang.' }),
  semester: formNumber((n) => n.int().min(1, { message: 'Semester 1 sampai 14.' }).max(14, { message: 'Semester 1 sampai 14.' }), 'Isi semester.'),
  ipk: z.preprocess((value) => (value === '' || value === undefined ? null : value),
    z.coerce.number().min(0, { message: 'IPK 0 sampai 4.' }).max(4, { message: 'IPK 0 sampai 4.' }).nullable()),
  cvFileId: optionalId,
  ktmFileId: optionalId,
  transkripFileId: optionalId,
  portofolioUrl: z.preprocess((value) => (value === '' ? null : value), z.string().trim().url({ message: 'Tulis tautan lengkap, diawali https://.' }).max(300).nullable().optional()),
  // Syarat klien 2026-11-11: hanya mahasiswa aktif.
  mahasiswaAktif: z.literal(true, { error: 'Centang pernyataan bahwa Anda masih mahasiswa aktif.' }),
});
const siswaProfile = z.object({
  ...common,
  kategori: z.literal('siswa'),
  nim: z.string().trim().regex(/^\d{10}$/, { message: 'NISN terdiri dari 10 angka.' }),
  kampus: institutionBody.extend({ type: z.enum(['smk', 'sma', 'lainnya'], { error: 'Pilih jenis sekolah.' }) }),
  kelas: z.coerce.number({ error: 'Pilih kelas.' }).int().min(10, { message: 'Pilih kelas.' }).max(13, { message: 'Pilih kelas.' }),
  guruPembimbing: z.string().trim().min(2, { message: 'Tulis nama guru pembimbing.' }).max(120),
  siswaAktif: z.literal(true, { error: 'Centang pernyataan bahwa Anda masih siswa aktif.' }),
});
export const profileBody = z.preprocess(
  (body) => (body && typeof body === 'object' && !body.kategori ? { ...body, kategori: 'mahasiswa' } : body),
  z.discriminatedUnion('kategori', [mahasiswaProfile, siswaProfile]),
);

// Lamaran ke satu kuota. Surat pengantar kampus, jenis magang, dan periode wajib untuk mahasiswa (keputusan klien
// 2026-11-11) dan dicek di service; siswa SMK/SMA cukup memilih kuota (periode mengikuti kuota).
export const applyBody = z.object({
  requestId: id,
  suratPengantarFileId: formId('Unggah surat pengantar dari kampus.').optional(),
  jenisMagang: z.enum(['wajib_kurikulum', 'mbkm', 'mandiri'], { error: 'Pilih jenis magang.' }).optional(),
  periodeMulai: date.optional(),
  periodeSelesai: date.optional(),
  motivasi: optionalText(2000),
});
