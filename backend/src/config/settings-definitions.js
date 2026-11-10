import { z } from './zod.js';

const day = z.number().int().min(1).max(31);
const documentType = z.enum(['kartu_pelajar', 'kk', 'ktp', 'bpjs_tk']);

// Satu-satunya daftar kunci settings. Seed mengisi nilai awal dari sini, dan PATCH hanya menerima kunci yang ada di sini.
export const settingDefinitions = {
  cutoff_start_day: { value: 26, description: 'Tanggal awal periode cut-off (bulan sebelumnya).', schema: day },
  cutoff_end_day: { value: 25, description: 'Tanggal akhir periode cut-off.', schema: day },
  reminder_days_before_end: {
    value: 30,
    description: 'Berapa hari sebelum tanggal selesai peserta PIC Divisi diingatkan membuat kebutuhan pengganti dan mengisi nilai. Penilaian juga dibuka sejak hari itu.',
    schema: z.number().int().min(1).max(90),
  },
  mou_reminder_days: {
    value: [90, 60, 30],
    description: 'Hari sebelum MOU berakhir saat HRD diingatkan.',
    schema: z.array(z.number().int().min(1).max(365)).min(1).max(5),
  },
  participant_documents: {
    value: { wajib: ['kartu_pelajar', 'kk'], opsional: ['ktp', 'bpjs_tk'] },
    description: 'Dokumen peserta yang wajib dan opsional.',
    schema: z.object({ wajib: z.array(documentType), opsional: z.array(documentType) }),
  },
  upload_max_size_mb: { value: 5, description: 'Ukuran maksimum satu file unggahan (MB).', schema: z.number().int().min(1).max(25) },
  upload_allowed_mimes: {
    value: ['application/pdf', 'image/jpeg', 'image/png'],
    description: 'Jenis file yang boleh diunggah, diperiksa dari isi file.',
    schema: z.array(z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])).min(1),
  },
  monthly_cap: {
    value: null,
    description: 'Batas penerimaan peserta per bulan. Kosong berarti tidak aktif.',
    schema: z.number().int().min(1).nullable(),
  },
  data_retention_days: {
    value: null,
    description: 'Masa simpan data pribadi peserta setelah selesai (hari). Kosong berarti belum ditetapkan.',
    schema: z.number().int().min(30).nullable(),
  },
  reset_password_ttl_minutes: {
    value: 60,
    description: 'Masa berlaku tautan atur ulang kata sandi (menit).',
    schema: z.number().int().min(10).max(1440),
  },
  account_invite_ttl_hours: {
    value: 72,
    description: 'Masa berlaku tautan atur kata sandi untuk akun baru (jam).',
    schema: z.number().int().min(1).max(336),
  },
  status_link_ttl_days: {
    value: 365,
    description: 'Masa berlaku tautan cek status pengajuan untuk siswa (hari).',
    schema: z.number().int().min(7).max(730),
  },
  letter_number_format: {
    value: '{nomor}/{jenis}/PKL-HRD/{bulan_romawi}/{tahun}',
    description: 'Format nomor surat. {nomor} urutan 3 digit per perusahaan, {perusahaan} nama singkat perusahaan, {jenis} kode jenis surat (BLS, PMH, KET, PGB, PGL, PBH, PPJ), {bulan_romawi}, {tahun}. Tanpa {jenis}, semua jenis memakai satu urutan. Sementara, sampai HRD menetapkan format resmi (A17).',
    schema: z.string().trim().min(5).max(80).refine((value) => value.includes('{nomor}'), { message: 'Format wajib memuat {nomor}.' }),
  },
  evaluation_aspects: {
    value: ['Keterampilan teknis', 'Ketelitian dan mutu kerja', 'Inisiatif', 'Keselamatan kerja (K3)'],
    description: 'Kompetensi umum yang dinilai Divisi (skala 0–100) bila divisi atau workshop peserta belum punya kompetensi sendiri.',
    schema: z.array(z.string().trim().min(2).max(60)).min(1).max(12)
      .refine((list) => new Set(list.map((x) => x.toLowerCase())).size === list.length, { message: 'Nama aspek tidak boleh sama.' }),
  },
  // Unsur kepribadian di daftar nilai sertifikat (template klien), sama untuk semua divisi.
  evaluation_personality: {
    value: ['Disiplin', 'Tanggung Jawab', 'Komunikasi', 'Etos Kerja', 'Antusias Belajar'],
    description: 'Unsur kepribadian yang dinilai Divisi untuk setiap peserta, skala 0–100. Nilai akhir adalah rata-rata dari rata-rata kompetensi dan rata-rata kepribadian.',
    schema: z.array(z.string().trim().min(2).max(60)).max(12)
      .refine((list) => new Set(list.map((x) => x.toLowerCase())).size === list.length, { message: 'Nama unsur tidak boleh sama.' }),
  },
  // Predikat (template klien): huruf per nilai di daftar nilai, nama di depan sertifikat dan surat keterangan. Satu baris
  // per predikat: nilai minimal, huruf, lalu nama. Nilai memakai predikat dengan nilai minimal tertinggi yang terlampaui.
  evaluation_predicates: {
    value: ['90 A Sangat Baik', '80 B Baik', '70 C Cukup', '0 D Kurang'],
    description: 'Predikat nilai: nilai minimal, huruf, lalu nama, satu per baris (mis. 90 A Sangat Baik). Harus ada predikat dengan nilai minimal 0.',
    schema: z.array(z.string().trim().regex(/^\d{1,3}\s+[A-E][+-]?\s+\S.{0,38}$/, { message: 'Tulis nilai minimal, huruf, lalu nama predikat, mis. 90 A Sangat Baik.' })).min(1).max(10)
      .refine((list) => list.some((line) => Number(line.split(/\s+/)[0]) === 0), { message: 'Harus ada predikat dengan nilai minimal 0.' })
      .refine((list) => list.every((line) => Number(line.split(/\s+/)[0]) <= 100), { message: 'Nilai minimal paling besar 100.' })
      .refine((list) => new Set(list.map((line) => Number(line.split(/\s+/)[0]))).size === list.length, { message: 'Nilai minimal tidak boleh sama.' }),
  },
  certificate_number_format: {
    value: '13.{nomor4}/{perusahaan}/{bulan_romawi}/{tahun}',
    description: 'Format nomor sertifikat PKL. {nomor} urutan 3 digit atau {nomor4} urutan 4 digit per perusahaan per tahun, {perusahaan} nama singkat perusahaan, {bulan_romawi}, {tahun}.',
    schema: z.string().trim().min(5).max(80).refine((value) => value.includes('{nomor}') || value.includes('{nomor4}'), { message: 'Format wajib memuat {nomor} atau {nomor4}.' }),
  },
  data_form_ttl_days: {
    value: 14,
    description: 'Masa berlaku tautan form data diri peserta (hari).',
    schema: z.number().int().min(1).max(90),
  },
  hrd_contact: {
    value: { email: null, phone: null },
    description: 'Kontak HRD yang ditampilkan saat tautan kedaluwarsa atau pendaftaran ditolak.',
    schema: z.object({ email: z.string().email().nullable(), phone: z.string().max(30).nullable() }),
  },
};
