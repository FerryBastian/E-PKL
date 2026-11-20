-- Pelamar yang didaftarkan HRD di program yang sudah ditutup (persetujuan klien 2026-11-20): kuota program ditambah satu
-- untuk pelamar ini. Penanda ini hanya dipakai aturan kuota dan tidak ditampilkan di aplikasi.
-- AlterTable
ALTER TABLE "application_students" ADD COLUMN "kursi_tambahan" BOOLEAN NOT NULL DEFAULT false;
