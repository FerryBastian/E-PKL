import { formNumber, z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

// Nama paling panjang 100 huruf (daftar klien 2026-11-16 punya butir 72 huruf, mis. di divisi Rubber).
export const NAME_MAX = 100;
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
    nama: z.string().trim().min(1).max(NAME_MAX),
    kelompok: z.enum(['kompetensi', 'kepribadian']).default('kompetensi'),
    nilai: formNumber((n) => n.int().min(0, { error: 'Nilai 0 sampai 100.' }).max(100, { error: 'Nilai 0 sampai 100.' }), 'Isi nilai 0 sampai 100.'),
  })).min(1).max(24),
  catatan: z.string().trim().max(1000).transform((v) => v || null).nullable().optional(),
  // Tanda tangan penanggung jawab (permintaan klien 2026-11-20): PNG dari kotak tanda tangan di form, sebagai data URL.
  // Jenis dan ukurannya diperiksa lagi dari isi berkas saat disimpan.
  tandaTangan: z.string({ error: 'Tanda tangani dulu sebelum mengirim nilai ke HRD.' })
    .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/, { error: 'Tanda tangani dulu sebelum mengirim nilai ke HRD.' })
    .max(1_500_000, { error: 'Gambar tanda tangan terlalu besar.' }),
});
export const returnBody = z.object({ alasan: z.string().trim().min(5, { error: 'Tulis alasan minimal 5 karakter.' }).max(1000) });

// Kompetensi penilaian per divisi dan workshop (review klien butir 11), diatur Divisi untuk divisinya sendiri atau HRD.
// Daftar kosong = ikut daftar di atasnya (workshop ikut divisi, divisi ikut kompetensi umum di Pengaturan).
export const aspectsParams = z.object({ divisionId: z.coerce.number().int().positive() });
const nameList = (noun) => z.array(z.string().trim().min(2, { error: `Nama ${noun} minimal 2 huruf.` }).max(NAME_MAX, { error: `Nama ${noun} paling panjang ${NAME_MAX} huruf.` }))
  .max(12, { error: `Paling banyak 12 ${noun}.` })
  .refine((list) => new Set(list.map((x) => x.toLowerCase())).size === list.length, { error: `Nama ${noun} tidak boleh sama.` });
const aspekList = nameList('kompetensi');
// Tidak dikirim = tidak diubah; daftar kosong = ikut daftar di atasnya.
const personalityList = nameList('unsur kepribadian').optional();
const skill = z.string().trim().max(80).transform((v) => v || null).nullable().default(null);
export const aspectsBody = z.object({
  aspekPenilaian: aspekList,
  aspekKepribadian: personalityList,
  kompetensiKeahlian: skill,
  workshops: z.array(z.object({
    id: z.coerce.number().int().positive(), aspekPenilaian: aspekList, aspekKepribadian: personalityList, kompetensiKeahlian: skill,
  })).max(100).default([]),
});
// Koreksi HRD sebelum sertifikat terbit: daftar lengkap kompetensi dan unsur kepribadian sesuai urutan baru.
export const correctBody = z.object({
  aspek: z.array(z.object({
    nama: z.string().trim().min(2, { error: 'Nama kompetensi minimal 2 huruf.' }).max(NAME_MAX, { error: `Nama kompetensi paling panjang ${NAME_MAX} huruf.` }),
    kelompok: z.enum(['kompetensi', 'kepribadian']),
    nilai: formNumber((n) => n.int().min(0, { error: 'Nilai 0 sampai 100.' }).max(100, { error: 'Nilai 0 sampai 100.' }), 'Isi nilai 0 sampai 100.'),
  })).min(1).max(30),
  kompetensiKeahlian: z.string().trim().max(80).transform((v) => v || null).nullable().optional(),
});
