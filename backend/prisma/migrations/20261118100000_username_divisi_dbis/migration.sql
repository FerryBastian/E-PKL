-- Kolom daftar Pengguna seperti Kelola Akun E-PROC (permintaan pengguna 2026-11-18): username dan divisi karyawan di DBIS.
-- Diisi setiap kali karyawan masuk lewat DBIS; akun yang belum masuk lagi sejak migration ini tetap kosong.
ALTER TABLE "users"
  ADD COLUMN "dbis_username" TEXT,
  ADD COLUMN "dbis_divisi" TEXT;
