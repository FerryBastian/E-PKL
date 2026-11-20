// Satu-satunya tempat nilai status database diubah menjadi label tampilan (DESIGN.md bagian 6).
// Label mengikuti dokumen workflow; nada warna mengikuti kelompok di tabel chip status.
export const statuses = {
  draft: { label: 'Draft', tone: 'netral' },
  diajukan: { label: 'Diajukan', tone: 'warn' },
  perlu_revisi: { label: 'Perlu Revisi', tone: 'warn' },
  disetujui: { label: 'Disetujui', tone: 'info' },
  // Akun instansi yang menunggu persetujuan bergabung (2026-11-13).
  menunggu_persetujuan: { label: 'Menunggu persetujuan', tone: 'warn' },
  // Jabatan DBIS yang belum dipetakan ke role E-PKL (2026-11-13).
  belum_diberi_akses: { label: 'Belum diberi akses', tone: 'warn' },
  disetujui_divisi: { label: 'Disetujui Divisi', tone: 'warn' },
  ditolak: { label: 'Ditolak', tone: 'bahaya' },
  dibuka: { label: 'Dibuka', tone: 'info' },
  terpenuhi: { label: 'Terpenuhi', tone: 'sukses' },

  pengajuan_masuk: { label: 'Pengajuan Masuk', tone: 'warn' },
  interview: { label: 'Interview', tone: 'info' },
  diterima: { label: 'Diterima', tone: 'sukses' },
  dijadwalkan: { label: 'Dijadwalkan', tone: 'info' },
  // Nurturing (review klien butir 6): laporan menunggu dijadwalkan HRD.
  dilaporkan: { label: 'Dilaporkan', tone: 'warn' },
  dibatalkan: { label: 'Dibatalkan', tone: 'netral' },
  hadir: { label: 'Hadir', tone: 'sukses' },
  tidak_hadir: { label: 'Tidak Hadir', tone: 'bahaya' },
  // Absensi dan izin dari DBIS (monitoring siswa instansi).
  terlambat: { label: 'Terlambat', tone: 'warn' },
  pulang_awal: { label: 'Pulang Awal', tone: 'warn' },
  kegiatan_sekolah: { label: 'Kegiatan Sekolah', tone: 'info' },
  alfa: { label: 'Alfa', tone: 'bahaya' },
  izin: { label: 'Izin', tone: 'info' },
  sakit: { label: 'Sakit', tone: 'info' },
  cuti: { label: 'Cuti', tone: 'info' },
  dijadwal_ulang: { label: 'Jadwal Ditutup', tone: 'netral' },

  menunggu_data: { label: 'Menunggu Data', tone: 'warn' },
  data_lengkap: { label: 'Data Lengkap', tone: 'sukses' },
  siap_mulai: { label: 'Siap Mulai', tone: 'info' },
  aktif: { label: 'Aktif', tone: 'info' },
  selesai: { label: 'Selesai', tone: 'netral' },
  mengundurkan_diri: { label: 'Mengundurkan Diri', tone: 'bahaya' },
  dikembalikan: { label: 'Dikembalikan', tone: 'bahaya' },

  diunggah: { label: 'Diunggah', tone: 'warn' },
  terverifikasi: { label: 'Terverifikasi', tone: 'sukses' },
  belum: { label: 'Belum', tone: 'netral' },
  diundang: { label: 'Diundang', tone: 'warn' },

  kedaluwarsa: { label: 'Kedaluwarsa', tone: 'bahaya' },
  akan_berakhir: { label: 'Akan Berakhir', tone: 'warn' },
  belum_berlaku: { label: 'Belum Berlaku', tone: 'netral' },
  tidak_ada: { label: 'Tanpa MOU', tone: 'warn' },
  menunggu_validasi: { label: 'Menunggu Validasi', tone: 'warn' },

  // Penilaian akhir dan sertifikat (workflow bagian 11).
  belum_dinilai: { label: 'Belum Dinilai', tone: 'netral' },
  menunggu_verifikasi: { label: 'Menunggu Verifikasi HRD', tone: 'warn' },
  perlu_perbaikan: { label: 'Perlu Perbaikan', tone: 'bahaya' },
  siap_diunduh: { label: 'Siap Diunduh', tone: 'sukses' },
  nonaktif: { label: 'Nonaktif', tone: 'netral' },
  arsip: { label: 'Arsip', tone: 'netral' },
  review_internal: { label: 'Review Internal', tone: 'warn' },
  dikirim: { label: 'Dikirim', tone: 'info' },
  direspons: { label: 'Direspons', tone: 'warn' },
  pembahasan: { label: 'Pembahasan', tone: 'info' },
  final: { label: 'Final', tone: 'info' },
  ditandatangani: { label: 'Ditandatangani', tone: 'sukses' },

  // Chat instansi dengan HRD.
  menunggu_hrd: { label: 'Menunggu HRD', tone: 'warn' },
  ditangani: { label: 'Ditangani', tone: 'netral' },

  diperiksa: { label: 'Diperiksa', tone: 'info' },
  terkirim: { label: 'Terkirim', tone: 'sukses' },

  pending: { label: 'Menunggu', tone: 'info' },
  sent: { label: 'Terkirim', tone: 'sukses' },
  failed: { label: 'Gagal', tone: 'bahaya' },
  // Pesan keluar saat pengiriman email dan WhatsApp dimatikan sementara (MESSAGING_PAUSED, 2026-11-18).
  ditahan: { label: 'Ditahan', tone: 'warn' },
};

export const statusLabel = (value) => statuses[value]?.label ?? value;
export const statusTone = (value) => statuses[value]?.tone ?? 'netral';

export const schoolTypeLabels = { smk: 'SMK', sma: 'SMA', universitas: 'Universitas', politeknik: 'Politeknik', lainnya: 'Lainnya' };

// Urutan tahap proposal MOU untuk Jejak Tahap (dokumen workflow bagian 12).
export const proposalSteps = ['draft', 'review_internal', 'dikirim', 'direspons', 'pembahasan', 'final', 'ditandatangani']
  .map((key) => ({ key, label: statuses[key].label }));

export const letterTypeLabels = {
  permohonan: 'Permohonan', balasan: 'Balasan', pengembalian: 'Pengembalian', pengembalian_pelanggaran: 'Pengembalian (pelanggaran)',
  pemberhentian: 'Pemberhentian', keterangan_pkl: 'Keterangan PKL', perpanjangan: 'Perpanjangan',
};
// Setiap jenis surat punya satu asal. Urutannya mengikuti alur: pendaftaran, masa PKL, lalu surat yang dibuat HRD.
// Surat otomatis: `saat` (pasif) dan `oleh` (kalimat aktif setelah nama pembuat) menyebut peristiwa pemicunya. Surat
// buatan HRD: `tempat`. `langsungSetuju` = surat otomatis yang tidak melewati persetujuan (workflow bagian 12: surat
// balasan dibuat otomatis dari template); surat otomatis lain lahir sebagai Draft.
export const letterOrigins = {
  balasan: { saat: 'calon peserta PKL diterima', oleh: 'menerima calon peserta PKL', langsungSetuju: true },
  perpanjangan: { saat: 'perpanjangan disetujui', oleh: 'menyetujui perpanjangan', langsungSetuju: true },
  pengembalian: { saat: 'peserta ditarik instansinya', oleh: 'mencatat peserta ditarik instansinya' },
  pengembalian_pelanggaran: { saat: 'peserta dikembalikan karena pelanggaran', oleh: 'mengembalikan peserta karena pelanggaran' },
  pemberhentian: { saat: 'PKL peserta dihentikan perusahaan', oleh: 'menghentikan PKL peserta' },
  keterangan_pkl: { tempat: 'dari detail peserta' },
  permohonan: { tempat: 'lewat Buat surat permohonan' },
};
// Nurturing: kategori pelanggaran dan hasil. SP diajukan di DBIS; E-PKL hanya mencatat tingkatnya.
export const nurturingCategoryLabels = { absensi: 'Absensi', kedisiplinan: 'Kedisiplinan', sikap_etika: 'Sikap dan etika', k3: 'Keselamatan kerja (K3)', lainnya: 'Lainnya' };
// Kalimat surat pengembalian karena pelanggaran per kategori, sama dengan config/letter-templates.js di backend (2026-11-12).
const violationWords = { absensi: ' absensi', kedisiplinan: ' kedisiplinan', sikap_etika: ' sikap dan etika', k3: ' keselamatan kerja (K3)', lainnya: '' };
export const violationSentence = (kategori) => `mengenai pelanggaran${violationWords[kategori] ?? ''} yang dilakukan oleh siswa`;
// Cara peserta berhenti lebih awal untuk instansi (Monitoring siswa, 2026-11-12), dari `berakhir` { jenis, kategori }.
// `endingLine` untuk baris di bawah lencana status: mengundurkan diri cukup tanggalnya, karena lencana sudah menyebutnya.
export function endingLine(status, berakhir, formatDate) {
  const tanggal = berakhir?.tanggal ? formatDate(berakhir.tanggal) : '';
  if (status === 'mengundurkan_diri') return tanggal ? `Berhenti ${tanggal}` : 'Berhenti sebelum PKL selesai';
  return tanggal ? `${endingLabel(status, berakhir)}, ${tanggal}` : endingLabel(status, berakhir);
}
export function endingLabel(status, berakhir) {
  if (status === 'mengundurkan_diri') return 'Mengundurkan diri';
  const word = violationWords[berakhir?.kategori] ?? '';
  if (berakhir?.jenis === 'ditarik_instansi') return 'Dikembalikan, ditarik instansi';
  if (berakhir?.jenis === 'pelanggaran') return `Dikembalikan karena pelanggaran${word}`;
  if (berakhir?.jenis === 'dikeluarkan') return `Dikeluarkan dari PKL karena pelanggaran${word}`;
  return 'Dikembalikan ke instansi';
}
export const nurturingResultLabels = { pembinaan: 'Pembinaan', sp1: 'SP 1', sp2: 'SP 2', sp3: 'SP 3', dikembalikan: 'Dikembalikan ke instansi' };
export const sourceLabels = { sekolah: 'Diajukan instansi', siswa: 'Mendaftar sendiri' };

export const requestTypeLabels = { rutin: 'Rutin', tambahan: 'Tambahan' };
// Sasaran kuota (2026-11-11).
export const audienceLabels = { semua: 'SMK/SMA dan mahasiswa', sekolah: 'SMK/SMA sederajat', mahasiswa: 'Mahasiswa' };

// Alur utama pengajuan kebutuhan (instruksi 6.1). Perlu Revisi dan Ditolak ditampilkan sebagai keadaan tahap Diajukan.
export const requestSteps = ['draft', 'diajukan', 'disetujui', 'dibuka', 'terpenuhi'].map((key) => ({ key, label: statuses[key].label }));

// Alur seleksi pelamar (instruksi 6.2). Ditolak tampil sebagai cabang berhenti.
export const applicantSteps = ['pengajuan_masuk', 'interview', 'diterima'].map((key) => ({ key, label: statuses[key].label }));

// Alur peserta (instruksi 6.3). Mengundurkan Diri dan Dikembalikan tampil sebagai cabang berhenti.
export const participantSteps = ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai'].map((key) => ({ key, label: statuses[key].label }));
export const documentLabels = {
  kartu_pelajar: 'Kartu pelajar atau KTM', kk: 'Kartu Keluarga', surat_pernyataan: 'Surat pernyataan bermaterai', ktp: 'KTP', bpjs_tk: 'Kartu BPJS Ketenagakerjaan',
};
export const ownerLabels = { sendiri: 'Rekening sendiri', orang_tua: 'Rekening orang tua' };

export const roleLabels = { admin: 'Admin', hrd: 'HRD', divisi: 'Divisi', pemohon: 'Instansi', mahasiswa: 'Mahasiswa' };
// Lamaran mahasiswa yang melamar sendiri (2026-11-11).
export const levelLabels = { d3: 'D3', d4: 'D4', s1: 'S1', s2: 'S2' };
// Kelas siswa SMK/SMA yang mendaftar sendiri (2026-11-17); SMK empat tahun punya kelas XIII.
export const gradeLabels = { 10: 'X', 11: 'XI', 12: 'XII', 13: 'XIII' };
export const internshipTypeLabels = { wajib_kurikulum: 'Magang wajib kurikulum', mbkm: 'MBKM', mandiri: 'Magang mandiri' };

// Jurusan pendaftar untuk HRD (permintaan klien 2026-11-20): semua jurusan boleh mendaftar ke semua program, dan yang di
// luar jurusan utama program ditandai supaya tetap terlihat saat menyeleksi.
export const majorLabel = (a) => (a.jurusanUtama === false ? `${a.major.name} (di luar jurusan utama)` : a.major.name);
