import { z } from '../../config/zod.js';
import { isDateString } from '../../utils/dates.js';
import { institutionBody } from '../institutions/institutions.schema.js';

const id = z.coerce.number().int().positive();
const date = z.string().refine(isDateString, { message: 'Tanggal tidak valid.' });
const optionalId = id.nullable().optional();
const optionalText = (max) => z.string().trim().max(max).transform((value) => value || null).nullable().optional();

export const idParams = z.object({ id });

// Akun Google baru memilih menjadi mahasiswa sebelum mengisi identitas instansi.
export const accountTypeBody = z.object({ jenis: z.literal('mahasiswa') });

// Profil mahasiswa yang melamar sendiri. Kampus memakai isian identitas instansi (hasil pencarian atau manual), hanya
// jenis kampus. CV dan KTM wajib sebelum melamar, dicek saat melamar supaya profil bisa disimpan bertahap.
export const profileBody = z.object({
  nama: z.string().trim().min(2, { message: 'Tulis nama lengkap.' }).max(120),
  nim: z.string().trim().regex(/^[0-9A-Za-z./-]{4,30}$/, { message: 'NIM berisi 4 sampai 30 huruf atau angka.' }),
  kampus: institutionBody.extend({ type: z.enum(['universitas', 'politeknik', 'lainnya'], { error: 'Pilih jenis kampus.' }) }),
  majorId: id,
  jenjang: z.enum(['d3', 'd4', 's1', 's2'], { error: 'Pilih jenjang.' }),
  semester: z.coerce.number().int().min(1, { message: 'Semester 1 sampai 14.' }).max(14, { message: 'Semester 1 sampai 14.' }),
  ipk: z.preprocess((value) => (value === '' || value === undefined ? null : value),
    z.coerce.number().min(0, { message: 'IPK 0 sampai 4.' }).max(4, { message: 'IPK 0 sampai 4.' }).nullable()),
  phone: z.string().trim().min(8).max(20).regex(/^[0-9+\-\s]+$/, { message: 'Nomor HP hanya berisi angka.' }),
  cvFileId: optionalId,
  ktmFileId: optionalId,
  transkripFileId: optionalId,
  portofolioUrl: z.preprocess((value) => (value === '' ? null : value), z.string().trim().url({ message: 'Tulis tautan lengkap, diawali https://.' }).max(300).nullable().optional()),
  // Syarat klien 2026-11-11: hanya mahasiswa aktif.
  mahasiswaAktif: z.literal(true, { error: 'Centang pernyataan bahwa Anda masih mahasiswa aktif.' }),
});

export const applyBody = z.object({
  requestId: id,
  // Surat pengantar dari kampus wajib (keputusan klien 2026-11-11).
  suratPengantarFileId: z.coerce.number({ error: 'Unggah surat pengantar dari kampus.' }).int().positive(),
  jenisMagang: z.enum(['wajib_kurikulum', 'mbkm', 'mandiri'], { error: 'Pilih jenis magang.' }),
  periodeMulai: date,
  periodeSelesai: date,
  motivasi: optionalText(2000),
});
