import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

export const participantParams = z.object({ participantId: z.coerce.number().int().positive() });
export const STATES = ['belum_dinilai', 'menunggu_verifikasi', 'perlu_perbaikan', 'siap_diunduh'];
const listFilters = {
  status: z.enum(STATES).optional(),
  divisionId: z.coerce.number().int().positive().optional(),
};
export const listQueryEvaluations = listQuery(['tanggalSelesai', 'nama'], 'tanggalSelesai').extend(listFilters);
// Urutan divisi sudah tetap (lihat service.groups), jadi `sort` diabaikan.
export const groupsQueryEvaluations = listQuery(['tanggalSelesai'], 'tanggalSelesai').extend(listFilters);
export const bulkVerifyBody = z.object({
  participantIds: z.array(z.coerce.number().int().positive()).min(1, { message: 'Pilih minimal satu peserta.' }).max(50, { message: 'Maksimal 50 peserta sekali proses.' })
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Ada peserta yang terpilih dua kali.' }),
});
export const submitBody = z.object({
  // `kelompok`: kompetensi (bawaan) atau kepribadian, sesuai dua tabel di daftar nilai sertifikat.
  aspek: z.array(z.object({
    nama: z.string().trim().min(1).max(60),
    kelompok: z.enum(['kompetensi', 'kepribadian']).default('kompetensi'),
    nilai: z.coerce.number().int().min(0, { error: 'Nilai 0 sampai 100.' }).max(100, { error: 'Nilai 0 sampai 100.' }),
  })).min(1).max(24),
  catatan: z.string().trim().max(1000).transform((v) => v || null).nullable().optional(),
});
export const returnBody = z.object({ alasan: z.string().trim().min(5, { error: 'Tulis alasan minimal 5 karakter.' }).max(1000) });

// Kompetensi penilaian per divisi dan workshop (review klien butir 11), diatur Divisi untuk divisinya sendiri atau HRD.
// Daftar kosong = ikut daftar di atasnya (workshop ikut divisi, divisi ikut kompetensi umum di Pengaturan).
export const aspectsParams = z.object({ divisionId: z.coerce.number().int().positive() });
const aspekList = z.array(z.string().trim().min(2, { error: 'Nama kompetensi minimal 2 huruf.' }).max(60, { error: 'Nama kompetensi paling panjang 60 huruf.' }))
  .max(12, { error: 'Paling banyak 12 kompetensi.' })
  .refine((list) => new Set(list.map((x) => x.toLowerCase())).size === list.length, { error: 'Nama kompetensi tidak boleh sama.' });
const skill = z.string().trim().max(80).transform((v) => v || null).nullable().default(null);
export const aspectsBody = z.object({
  aspekPenilaian: aspekList,
  kompetensiKeahlian: skill,
  workshops: z.array(z.object({ id: z.coerce.number().int().positive(), aspekPenilaian: aspekList, kompetensiKeahlian: skill })).max(100).default([]),
});
// Koreksi HRD sebelum sertifikat terbit: daftar lengkap kompetensi dan unsur kepribadian sesuai urutan baru.
export const correctBody = z.object({
  aspek: z.array(z.object({
    nama: z.string().trim().min(2, { error: 'Nama kompetensi minimal 2 huruf.' }).max(60, { error: 'Nama kompetensi paling panjang 60 huruf.' }),
    kelompok: z.enum(['kompetensi', 'kepribadian']),
    nilai: z.coerce.number().int().min(0, { error: 'Nilai 0 sampai 100.' }).max(100, { error: 'Nilai 0 sampai 100.' }),
  })).min(1).max(30),
  kompetensiKeahlian: z.string().trim().max(80).transform((v) => v || null).nullable().optional(),
});
