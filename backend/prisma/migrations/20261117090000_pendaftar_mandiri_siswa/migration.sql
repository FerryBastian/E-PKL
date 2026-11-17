-- Siswa SMK/SMA boleh mendaftar sendiri lewat akun Google (permintaan pengguna 2026-11-17).
CREATE TYPE "student_category" AS ENUM ('mahasiswa', 'siswa');

-- Profil pelamar mandiri: kategori, kelas, guru pembimbing, dan telepon instansi; isian khusus mahasiswa boleh kosong.
ALTER TABLE "student_profiles"
  ADD COLUMN "kategori" "student_category" NOT NULL DEFAULT 'mahasiswa',
  ADD COLUMN "kelas" INTEGER,
  ADD COLUMN "guru_pembimbing" TEXT,
  ADD COLUMN "telepon_instansi" TEXT,
  ALTER COLUMN "jenjang" DROP NOT NULL,
  ALTER COLUMN "semester" DROP NOT NULL;

-- Salinan isian di lamaran.
ALTER TABLE "student_application_details"
  ADD COLUMN "kategori" "student_category" NOT NULL DEFAULT 'mahasiswa',
  ADD COLUMN "kelas" INTEGER,
  ADD COLUMN "guru_pembimbing" TEXT,
  ADD COLUMN "telepon_instansi" TEXT,
  ALTER COLUMN "jenjang" DROP NOT NULL,
  ALTER COLUMN "semester" DROP NOT NULL,
  ALTER COLUMN "cv_file_id" DROP NOT NULL,
  ALTER COLUMN "ktm_file_id" DROP NOT NULL,
  ALTER COLUMN "jenis_magang" DROP NOT NULL;

-- Siswa yang mendaftar sendiri tidak mengunggah surat pengantar sekolah.
ALTER TABLE "applications" ALTER COLUMN "surat_pengajuan_file_id" DROP NOT NULL;
