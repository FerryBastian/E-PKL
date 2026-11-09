-- Peserta hasil impor sheet klien (docs/multi-perusahaan.md tahap 5): tanpa pengajuan, kuota, jurusan, NISN, atau email,
-- ditambah kolom dari sheet. Aturan hapus tetap RESTRICT seperti sebelumnya.
-- AlterTable
ALTER TABLE "participants" ADD COLUMN     "imported_at" TIMESTAMPTZ(6),
ADD COLUMN     "nama_ktp" TEXT,
ADD COLUMN     "nik" TEXT,
ADD COLUMN     "pic" TEXT,
ADD COLUMN     "status_bpjs" TEXT,
ADD COLUMN     "surat_pernyataan" BOOLEAN,
ALTER COLUMN "application_student_id" DROP NOT NULL,
ALTER COLUMN "request_id" DROP NOT NULL,
ALTER COLUMN "major_id" DROP NOT NULL,
ALTER COLUMN "nisn_nim" DROP NOT NULL,
ALTER COLUMN "email" DROP NOT NULL;

