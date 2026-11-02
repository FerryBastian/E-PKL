-- Akun sekolah dan akun siswa digabung menjadi satu peran "pemohon" (instruksi bagian 4).
-- Jalur sekolah atau mandiri kini dipilih per pengajuan, dan akun tidak lagi menunggu persetujuan HRD.
ALTER TYPE "role" RENAME VALUE 'siswa' TO 'pemohon';
UPDATE "users" SET "role" = 'pemohon', "approved_at" = COALESCE("approved_at", NOW()) WHERE "role" = 'sekolah';

-- PostgreSQL tidak bisa menghapus nilai enum, jadi tipe dibuat ulang tanpa 'sekolah'.
ALTER TYPE "role" RENAME TO "role_old";
CREATE TYPE "role" AS ENUM ('admin', 'hrd', 'divisi', 'pemohon');
ALTER TABLE "users" ALTER COLUMN "role" TYPE "role" USING ("role"::text::"role");
DROP TYPE "role_old";
