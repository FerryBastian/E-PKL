import { z } from './zod.js';

const day = z.number().int().min(1).max(31);
const documentType = z.enum(['kartu_pelajar', 'kk', 'ktp', 'bpjs_tk', 'surat_pernyataan']);

// Satu-satunya daftar kunci settings. Seed mengisi nilai awal dari sini, dan PATCH hanya menerima kunci yang ada di sini.
export const settingDefinitions = {
  cutoff_start_day: { value: 26, description: 'Tanggal awal periode cut-off (bulan sebelumnya).', schema: day },
  cutoff_end_day: { value: 25, description: 'Tanggal akhir periode cut-off.', schema: day },
  // Deteksi rolling yang belum dicatat (2026-11-20): peserta yang absen di lokasi lain sekian hari kerja berturut-turut.
  anomali_lokasi_hari: {
    value: 3,
    description: 'Berapa hari kerja berturut-turut peserta absen di lokasi lain dari penempatannya (menurut lokasi absen DBIS) sebelum ditandai Penempatan tidak sesuai absensi.',
    schema: z.number().int().min(1).max(30),
  },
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
    value: { wajib: ['kartu_pelajar', 'kk', 'surat_pernyataan'], opsional: ['ktp', 'bpjs_tk'] },
    description: 'Dokumen peserta yang wajib dan opsional.',
    schema: z.object({ wajib: z.array(documentType), opsional: z.array(documentType) }),
  },
  upload_max_size_mb: { value: 5, description: 'Ukuran maksimum satu file unggahan (MB).', schema: z.number().int().min(1).max(25) },
  // Batas khusus gambar (permintaan pengguna 2026-11-16: 1 MB per gambar). PDF dan dokumen lain tetap memakai
  // upload_max_size_mb, karena surat hasil pindai sering lebih dari 1 MB.
  upload_max_image_size_mb: {
    value: 1,
    description: 'Ukuran maksimum satu gambar unggahan (MB).',
    schema: z.number().int().min(1).max(25),
  },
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
  evaluation_aspects: {
    value: ['Keterampilan teknis', 'Ketelitian dan mutu kerja', 'Inisiatif', 'Keselamatan kerja (K3)'],
    description: 'Kompetensi umum yang dinilai Divisi (skala 0–100) bila divisi atau workshop peserta belum punya kompetensi sendiri.',
    schema: z.array(z.string().trim().min(2).max(100)).min(1).max(12)
      .refine((list) => new Set(list.map((x) => x.toLowerCase())).size === list.length, { message: 'Nama aspek tidak boleh sama.' }),
  },
  // Unsur kepribadian di daftar nilai sertifikat (template klien), sama untuk semua divisi.
  evaluation_personality: {
    value: ['Disiplin', 'Tanggung Jawab', 'Komunikasi', 'Etos Kerja', 'Antusias Belajar'],
    description: 'Unsur kepribadian yang dinilai Divisi untuk setiap peserta, skala 0–100. Nilai akhir adalah rata-rata dari rata-rata kompetensi dan rata-rata kepribadian.',
    schema: z.array(z.string().trim().min(2).max(100)).max(12)
      .refine((list) => new Set(list.map((x) => x.toLowerCase())).size === list.length, { message: 'Nama unsur tidak boleh sama.' }),
  },
  // Predikat (template klien): huruf per nilai di daftar nilai, nama di depan sertifikat dan surat keterangan. Satu baris
  // per predikat: nilai minimal, huruf, lalu nama. Nilai memakai predikat dengan nilai minimal tertinggi yang terlampaui.
  // Batas huruf dari daftar kompetensi klien 2026-11-16 (>=90 A, >=80 B, >=70 C, >=60 D, sisanya E); nama D dan E belum
  // diberikan klien, jadi memakai Kurang dan Sangat Kurang sampai HRD menggantinya di Pengaturan.
  evaluation_predicates: {
    value: ['90 A Sangat Baik', '80 B Baik', '70 C Cukup', '60 D Kurang', '0 E Sangat Kurang'],
    description: 'Predikat nilai: nilai minimal, huruf, lalu nama, satu per baris (mis. 90 A Sangat Baik). Harus ada predikat dengan nilai minimal 0.',
    schema: z.array(z.string().trim().regex(/^\d{1,3}\s+[A-E][+-]?\s+\S.{0,38}$/, { message: 'Tulis nilai minimal, huruf, lalu nama predikat, mis. 90 A Sangat Baik.' })).min(1).max(10)
      .refine((list) => list.some((line) => Number(line.split(/\s+/)[0]) === 0), { message: 'Harus ada predikat dengan nilai minimal 0.' })
      .refine((list) => list.every((line) => Number(line.split(/\s+/)[0]) <= 100), { message: 'Nilai minimal paling besar 100.' })
      .refine((list) => new Set(list.map((line) => Number(line.split(/\s+/)[0]))).size === list.length, { message: 'Nilai minimal tidak boleh sama.' }),
  },
  uang_saku_maksimal: {
    value: 600000,
    description: 'Uang saku maksimal per periode cut-off (rupiah). Uang saku peserta = total worktime peserta ÷ worktime periode × nilai ini.',
    schema: z.number().int().min(0).max(100000000),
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

// Aturan DTECH dan BMI dibedakan (keputusan pengguna 2026-11-16): setiap kunci berlaku per perusahaan, kecuali aturan
// akun dan unggahan di bawah, karena akun superadmin dan instansi tidak terikat ke satu perusahaan. Kunci baru otomatis
// per perusahaan.
export const GLOBAL_SETTINGS = new Set(['upload_max_size_mb', 'upload_max_image_size_mb', 'upload_allowed_mimes', 'reset_password_ttl_minutes', 'account_invite_ttl_hours']);
export const isPerCompany = (key) => !GLOBAL_SETTINGS.has(key);
