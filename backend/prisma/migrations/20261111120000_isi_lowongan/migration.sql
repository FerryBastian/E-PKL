-- Isi detail lowongan publik (2026-11-11): tugas dan kompetensi per kebutuhan, profil singkat dan fasilitas PKL per perusahaan.

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "fasilitas_pkl" TEXT,
ADD COLUMN     "tentang" TEXT;

-- AlterTable
ALTER TABLE "placement_requests" ADD COLUMN     "kompetensi" TEXT,
ADD COLUMN     "tugas" TEXT;

