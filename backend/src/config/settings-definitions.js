import { z } from './zod.js';

const day = z.number().int().min(1).max(31);
const documentType = z.enum(['kartu_pelajar', 'kk', 'ktp', 'bpjs_tk']);

// Satu-satunya daftar kunci settings. Seed mengisi nilai awal dari sini, dan PATCH hanya menerima kunci yang ada di sini.
export const settingDefinitions = {
  cutoff_start_day: { value: 26, description: 'Tanggal awal periode cut-off (bulan sebelumnya).', schema: day },
  cutoff_end_day: { value: 25, description: 'Tanggal akhir periode cut-off.', schema: day },
  reminder_days_before_end: {
    value: 14,
    description: 'Berapa hari sebelum tanggal selesai peserta PIC Divisi diingatkan membuat kebutuhan baru.',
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
    description: 'Format nomor surat. {nomor} urutan 3 digit, {jenis} kode jenis surat (BLS, PMH, KET, PGB, PPJ), {bulan_romawi}, {tahun}. Tanpa {jenis}, semua jenis memakai satu urutan. Sementara, sampai HRD menetapkan format resmi (A17).',
    schema: z.string().trim().min(5).max(80).refine((value) => value.includes('{nomor}'), { message: 'Format wajib memuat {nomor}.' }),
  },
  evaluation_aspects: {
    value: ['Kedisiplinan', 'Keterampilan teknis', 'Kerja sama', 'Inisiatif', 'Keselamatan kerja (K3)'],
    description: 'Aspek penilaian akhir yang diisi Divisi untuk setiap peserta, skala 0–100. Nilai akhir adalah rata-ratanya.',
    schema: z.array(z.string().trim().min(2).max(60)).min(1).max(12)
      .refine((list) => new Set(list.map((x) => x.toLowerCase())).size === list.length, { message: 'Nama aspek tidak boleh sama.' }),
  },
  certificate_number_format: {
    value: '{nomor}/SERT/PKL-HRD/{bulan_romawi}/{tahun}',
    description: 'Format nomor sertifikat PKL. {nomor} urutan 3 digit per tahun, {bulan_romawi}, {tahun}.',
    schema: z.string().trim().min(5).max(80).refine((value) => value.includes('{nomor}'), { message: 'Format wajib memuat {nomor}.' }),
  },
  company_profile: {
    value: {
      name: 'PT DTech Inovasi Indonesia',
      address: 'Jl Nusantara 18 Canden, Salatiga, Indonesia 50742',
      city: 'Salatiga',
      mapsUrl: 'https://maps.app.goo.gl/G1YvQDZ9XVbYEYsm6',
      signerName: '[NAMA PENANDA TANGAN]',
      signerTitle: 'HR Department',
    },
    description: 'Identitas perusahaan untuk kop surat dan portal publik (nama, alamat, tautan peta), serta penanda tangan surat.',
    schema: z.object({
      name: z.string().trim().min(1).max(120),
      address: z.string().trim().min(1).max(300),
      city: z.string().trim().min(1).max(60),
      mapsUrl: z.string().trim().url().startsWith('https://').max(300).nullable().optional(),
      signerName: z.string().trim().min(1).max(120),
      signerTitle: z.string().trim().min(1).max(120),
    }),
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
